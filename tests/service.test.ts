import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import {
  type HeadsetOperationError,
  HeadsetService,
  type TransportFactory,
} from '../src/main/hardware/service.ts'
import {
  AccessDeniedError,
  type DongleInfo,
  type FeatureTransport,
} from '../src/main/hardware/transport.ts'
import { SettingsStore } from '../src/main/settings.ts'
import { configFromPreset, findPreset } from '../src/shared/presets.ts'

const dirs: string[] = []

afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true })
})

class FakeTransport implements FeatureTransport {
  readonly path = '/dev/hidraw-test'
  writes: number[][] = []
  closed = false
  state = {
    battery: 90,
    muted: true,
    link: true,
    dial: 8,
    lightsOn: true,
    sidetone: 0,
  }

  getFeature(reportId: number, length: number): number[] {
    let data: number[]
    switch (reportId) {
      case 0x49:
        data = [0x49, this.state.battery]
        break
      case 0x67:
        data = [0x67, this.state.muted ? 0 : 1]
        break
      case 0x68:
        data = [0x68, this.state.link ? 1 : 0]
        break
      case 0x62:
        data = [0x62, this.state.dial]
        break
      case 0x4a:
        data = [0x4a, this.state.lightsOn ? 1 : 0]
        break
      case 0x5c:
        data = [0x5c, this.state.sidetone]
        break
      case 0x61:
        data = [
          0x61,
          ...Array.from('MM0170-LO0109239', char => char.charCodeAt(0)),
        ]
        break
      case 0x51:
        data = [0x51, 2, 9, 1, 2, 9, 1, 0, 0, 0, 0, 0, 0]
        break
      default:
        throw new Error(`unexpected report ${reportId}`)
    }
    return data.slice(0, length)
  }

  setFeature(data: number[]): void {
    this.writes.push([...data])
    if (data[0] === 0x4b) this.state.lightsOn = data[1] === 1
    if (data[0] === 0x5d) this.state.sidetone = data[1]
  }

  close(): void {
    this.closed = true
  }
}

class FakeFactory implements TransportFactory {
  dongles: DongleInfo[] = [
    {
      path: '/dev/hidraw-test',
      vendorId: 0x0ecb,
      productId: 0x205c,
      product: 'JBL Quantum610 Wireless',
      manufacturer: 'Harman International Inc',
      serialNumber: '0000000000000000',
    },
  ]
  transport = new FakeTransport()
  failOpen: Error | null = null
  openCalls = 0

  discover(): DongleInfo[] {
    return this.dongles
  }

  open(): FeatureTransport {
    this.openCalls++
    if (this.failOpen) throw this.failOpen
    return this.transport
  }
}

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'qc-service-'))
  dirs.push(dir)
  const settings = new SettingsStore(join(dir, 'settings.json'))
  const factory = new FakeFactory()
  const service = new HeadsetService(settings, factory, async () => undefined)
  return { settings, factory, service }
}

describe('headset service', () => {
  it('reads the full status from a connected 610', () => {
    const { service } = setup()
    const snap = service.refresh()
    expect(snap.connection).toBe('ready')
    expect(snap.model).toMatchObject({
      id: 0x205c,
      name: 'Quantum 610 Wireless',
      verified: true,
      zones: ['logo'],
    })
    expect(snap.status).toEqual({
      connected: true,
      battery: 90,
      micMuted: true,
      dial: 8,
      lightsOn: true,
      sidetone: 'off',
      serial: 'MM0170-LO0109239',
      firmware: '1.9.2',
    })
  })

  it('reports no dongle when none is plugged in', () => {
    const { service, factory } = setup()
    factory.dongles = []
    const snap = service.refresh()
    expect(snap.connection).toBe('no-dongle')
    expect(snap.model).toBeNull()
    expect(factory.openCalls).toBe(0)
  })

  it('keeps unverified models read-only', () => {
    const { service, factory } = setup()
    factory.dongles = [
      {
        ...factory.dongles[0],
        productId: 0x2069,
        product: 'JBL Quantum810 Wireless',
      },
    ]
    const snap = service.refresh()
    expect(snap.connection).toBe('unverified')
    expect(snap.model).toMatchObject({
      name: 'Quantum 810 Wireless',
      verified: false,
    })
    expect(factory.openCalls).toBe(0)
  })

  it('reports lack of access without hiding the permission error', () => {
    const { service, factory } = setup()
    factory.failOpen = new AccessDeniedError()
    const snap = service.refresh()
    expect(snap.connection).toBe('no-access')
    expect(snap.error).toBe('access-denied')
  })

  it('reports a powered-off headset while keeping cached identity', () => {
    const { service, factory } = setup()
    service.refresh()
    factory.transport.state.link = false
    const snap = service.refresh()
    expect(snap.connection).toBe('headset-off')
    expect(snap.status.connected).toBe(false)
    expect(snap.status.battery).toBeNull()
    expect(snap.status.serial).toBe('MM0170-LO0109239')
    expect(snap.status.firmware).toBe('1.9.2')
  })

  it('rejects writes while the headset is off', async () => {
    const { service, factory } = setup()
    service.refresh()
    factory.transport.state.link = false
    service.refresh()
    await expect(service.setLights(false)).rejects.toMatchObject({
      code: 'headset-off',
    } satisfies Partial<HeadsetOperationError>)
  })

  it('toggles lights and sidetone and reflects the readback', async () => {
    const { service, factory } = setup()
    service.refresh()
    const off = await service.setLights(false)
    expect(off.status.lightsOn).toBe(false)
    expect(factory.transport.writes).toContainEqual([0x4b, 0])
    const on = await service.setLights(true)
    expect(on.status.lightsOn).toBe(true)

    const mid = await service.setSidetone('mid')
    expect(mid.status.sidetone).toBe('mid')
    expect(factory.transport.writes).toContainEqual([0x5d, 2])
  })

  it('applies a lighting preset in the vendor order and remembers it', async () => {
    const { service, factory, settings } = setup()
    service.refresh()
    const config = presetConfig('glitch')
    const snap = await service.applyLighting(config)
    expect(factory.transport.writes).toEqual([
      [0x4b, 0],
      [0x4c, 0, 25, 3],
      [0x4d, 0, 0, 128, 0, 255, 3, 0],
      [0x4d, 0, 1, 0, 255, 255, 3, 3],
      [0x4d, 0, 2, 255, 0, 128, 3, 6],
      [0x4c, 0, 25, 3],
      [0x4b, 1],
    ])
    expect(snap.lighting).toEqual(config)
    expect(settings.get().lighting).toEqual(config)
  })

  it('restores lights on when a lighting write fails midway', async () => {
    const { service, factory } = setup()
    service.refresh()
    const original = factory.transport.setFeature.bind(factory.transport)
    let calls = 0
    factory.transport.setFeature = (data: number[]) => {
      calls++
      if (calls === 3) throw new Error('usb hiccup')
      original(data)
    }
    const config = presetConfig('glitch')
    await expect(service.applyLighting(config)).rejects.toMatchObject({
      code: 'io',
    })
    expect(factory.transport.writes.at(-1)).toEqual([0x4b, 1])
  })

  it('reloads remembered lighting from settings on startup', () => {
    const { settings, factory } = setup()
    const config = presetConfig('sniper')
    settings.setLighting(config)
    const service = new HeadsetService(settings, factory, async () => undefined)
    expect(service.getSnapshot().lighting).toEqual(config)
  })
})

function presetConfig(id: string) {
  const preset = findPreset(id)
  if (!preset) throw new Error(`missing preset ${id}`)
  return configFromPreset(preset)
}
