import { lookupModel } from '../../shared/models.ts'
import type {
  DeviceSnapshot,
  HeadsetStatus,
  LightingConfig,
  SidetoneLevel,
} from '../../shared/types.ts'
import type { SettingsStore } from '../settings.ts'
import {
  encodeLightingAnimation,
  encodeLightingFrames,
  encodeLights,
  encodeSidetone,
  ProtocolError,
  parseBattery,
  parseDial,
  parseFirmware,
  parseLights,
  parseLink,
  parseMute,
  parseSerial,
  parseSidetone,
  REPORT,
  REPORT_LENGTH,
} from './protocol.ts'
import {
  AccessDeniedError,
  type DongleInfo,
  discoverDongles,
  type FeatureTransport,
  NodeHidTransport,
} from './transport.ts'

export type OperationErrorCode =
  | 'no-dongle'
  | 'no-access'
  | 'unverified'
  | 'headset-off'
  | 'protocol'
  | 'io'

export class HeadsetOperationError extends Error {
  constructor(readonly code: OperationErrorCode) {
    super(code)
    this.name = 'HeadsetOperationError'
  }
}

export interface TransportFactory {
  discover(): DongleInfo[]
  open(path: string): FeatureTransport
}

const defaultTransportFactory: TransportFactory = {
  discover: discoverDongles,
  open: path => new NodeHidTransport(path),
}

export function emptyStatus(): HeadsetStatus {
  return {
    connected: false,
    battery: null,
    micMuted: null,
    dial: null,
    lightsOn: null,
    sidetone: null,
    serial: null,
    firmware: null,
  }
}

function emptySnapshot(lighting: LightingConfig | null): DeviceSnapshot {
  return {
    connection: 'no-dongle',
    model: null,
    status: emptyStatus(),
    lighting,
    error: null,
  }
}

function modelView(dongle: DongleInfo) {
  const model = lookupModel(dongle.productId)
  if (!model) {
    return {
      id: dongle.productId,
      name: dongle.product || `0ecb:${dongle.productId.toString(16)}`,
      family: 'unknown',
      verified: false,
      zones: [],
    }
  }
  return {
    id: dongle.productId,
    name: model.name,
    family: model.family,
    verified: model.verified,
    zones: [...model.zones],
  }
}

export class HeadsetService {
  private snapshot: DeviceSnapshot
  private lighting: LightingConfig | null
  private transport: FeatureTransport | null = null
  private timer: NodeJS.Timeout | null = null
  private busy = false
  private queue: Promise<unknown> = Promise.resolve()
  private listeners = new Set<(snapshot: DeviceSnapshot) => void>()
  private info: { serial: string | null; firmware: string | null } = {
    serial: null,
    firmware: null,
  }

  constructor(
    private readonly settings: SettingsStore,
    private readonly transports: TransportFactory = defaultTransportFactory,
    private readonly delay: (ms: number) => Promise<void> = ms =>
      new Promise(resolve => setTimeout(resolve, ms)),
  ) {
    this.lighting = settings.get().lighting
    this.snapshot = emptySnapshot(this.lighting)
  }

  getSnapshot(): DeviceSnapshot {
    return this.snapshot
  }

  subscribe(listener: (snapshot: DeviceSnapshot) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  start(): void {
    if (this.timer) return
    this.pollOnce()
    this.timer = setInterval(() => this.pollOnce(), 1000)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.releaseTransport()
  }

  refresh(): DeviceSnapshot {
    this.pollOnce()
    return this.snapshot
  }

  setLights(on: boolean): Promise<DeviceSnapshot> {
    return this.enqueue(async () => {
      this.busy = true
      try {
        const transport = this.requireReady()
        this.guard(() => transport.setFeature(encodeLights(on)))
      } finally {
        this.busy = false
        this.pollOnce()
      }
      return this.snapshot
    })
  }

  setSidetone(level: SidetoneLevel): Promise<DeviceSnapshot> {
    return this.enqueue(async () => {
      this.busy = true
      try {
        const transport = this.requireReady()
        const packet = encodeSidetone(level)
        this.guard(() => transport.setFeature(packet))
      } finally {
        this.busy = false
        this.pollOnce()
      }
      return this.snapshot
    })
  }

  applyLighting(config: LightingConfig): Promise<DeviceSnapshot> {
    return this.enqueue(async () => {
      this.busy = true
      let transport: FeatureTransport | null = null
      try {
        transport = this.requireReady()
        const animation = encodeLightingAnimation(config)
        const frames = encodeLightingFrames(config)
        this.guard(() => transport?.setFeature(encodeLights(false)))
        await this.delay(1000)
        this.guard(() => transport?.setFeature(animation))
        await this.delay(300)
        for (const frame of frames) {
          this.guard(() => transport?.setFeature(frame))
          await this.delay(200)
        }
        this.guard(() => transport?.setFeature(animation))
        await this.delay(500)
        this.guard(() => transport?.setFeature(encodeLights(true)))
        this.settings.setLighting(config)
        this.lighting = this.settings.get().lighting
      } catch (error) {
        if (transport) {
          try {
            transport.setFeature(encodeLights(true))
          } catch {}
        }
        throw error
      } finally {
        this.busy = false
        this.pollOnce()
      }
      return this.snapshot
    })
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task)
    this.queue = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  private requireReady(): FeatureTransport {
    const state = this.snapshot.connection
    if (!this.transport || state === 'no-dongle') {
      throw new HeadsetOperationError('no-dongle')
    }
    if (state === 'no-access') throw new HeadsetOperationError('no-access')
    if (state === 'unverified') throw new HeadsetOperationError('unverified')
    if (state === 'headset-off') {
      throw new HeadsetOperationError('headset-off')
    }
    return this.transport
  }

  private guard<T>(fn: () => T): T {
    try {
      return fn()
    } catch (error) {
      if (error instanceof HeadsetOperationError) throw error
      if (error instanceof ProtocolError) {
        throw new HeadsetOperationError('protocol')
      }
      throw new HeadsetOperationError('io')
    }
  }

  private pollOnce(): void {
    if (this.busy) return
    try {
      const dongles = this.transports.discover()
      if (dongles.length === 0) {
        this.releaseTransport()
        this.publish({
          connection: 'no-dongle',
          model: null,
          status: emptyStatus(),
          lighting: this.lighting,
          error: null,
        })
        return
      }
      const dongle =
        dongles.find(item => lookupModel(item.productId)?.verified) ??
        dongles[0]
      const model = lookupModel(dongle.productId)
      const view = modelView(dongle)
      if (!model?.verified || !model.features) {
        this.releaseTransport()
        this.publish({
          connection: 'unverified',
          model: view,
          status: emptyStatus(),
          lighting: this.lighting,
          error: null,
        })
        return
      }
      const transport = this.ensureTransport(dongle.path)
      const link = parseLink(
        transport.getFeature(REPORT.link, REPORT_LENGTH.link),
      )
      this.readInfo(transport)
      if (!link) {
        this.publish({
          connection: 'headset-off',
          model: view,
          status: {
            ...emptyStatus(),
            serial: this.info.serial,
            firmware: this.info.firmware,
          },
          lighting: this.lighting,
          error: null,
        })
        return
      }
      this.publish({
        connection: 'ready',
        model: view,
        status: {
          connected: true,
          battery: this.optional(
            transport,
            REPORT.battery,
            REPORT_LENGTH.battery,
            parseBattery,
          ),
          micMuted: this.optional(
            transport,
            REPORT.mute,
            REPORT_LENGTH.mute,
            parseMute,
          ),
          dial: this.optional(
            transport,
            REPORT.dial,
            REPORT_LENGTH.dial,
            parseDial,
          ),
          lightsOn: this.optional(
            transport,
            REPORT.lights,
            REPORT_LENGTH.lights,
            parseLights,
          ),
          sidetone: this.optional(
            transport,
            REPORT.sidetone,
            REPORT_LENGTH.sidetone,
            parseSidetone,
          ),
          serial: this.info.serial,
          firmware: this.info.firmware,
        },
        lighting: this.lighting,
        error: null,
      })
    } catch (error) {
      this.releaseTransport()
      if (error instanceof AccessDeniedError) {
        this.publish({
          connection: 'no-access',
          model: null,
          status: emptyStatus(),
          lighting: this.lighting,
          error: 'access-denied',
        })
        return
      }
      const message = error instanceof Error ? error.message : String(error)
      this.publish({
        connection: 'no-dongle',
        model: null,
        status: emptyStatus(),
        lighting: this.lighting,
        error: message,
      })
    }
  }

  private ensureTransport(path: string): FeatureTransport {
    if (this.transport && this.transport.path === path) {
      return this.transport
    }
    this.releaseTransport()
    this.info = { serial: null, firmware: null }
    this.transport = this.transports.open(path)
    return this.transport
  }

  private releaseTransport(): void {
    try {
      this.transport?.close()
    } catch {}
    this.transport = null
    this.info = { serial: null, firmware: null }
  }

  private optional<T>(
    transport: FeatureTransport,
    reportId: number,
    length: number,
    parse: (data: readonly number[]) => T,
  ): T | null {
    try {
      return parse(transport.getFeature(reportId, length))
    } catch (error) {
      if (error instanceof ProtocolError) return null
      throw error
    }
  }

  private readInfo(transport: FeatureTransport): void {
    if (this.info.serial === null) {
      const serial = this.optional(
        transport,
        REPORT.serial,
        REPORT_LENGTH.serial,
        parseSerial,
      )
      if (serial) this.info.serial = serial
    }
    if (this.info.firmware === null) {
      const versions = this.optional(
        transport,
        REPORT.firmware,
        REPORT_LENGTH.firmware,
        parseFirmware,
      )
      if (versions && versions.length > 0) {
        this.info.firmware = [...new Set(versions)].join(' · ')
      }
    }
  }

  private publish(patch: Partial<DeviceSnapshot>): void {
    const next: DeviceSnapshot = { ...this.snapshot, ...patch }
    if (JSON.stringify(next) === JSON.stringify(this.snapshot)) return
    this.snapshot = next
    for (const listener of this.listeners) listener(next)
  }
}
