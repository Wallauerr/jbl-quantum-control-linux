import {
  type Biquad,
  EQ_SAMPLE_RATE,
  EQ_SLOTS,
  IDENTITY_BIQUAD,
} from '../../shared/eq.ts'
import { lookupModel } from '../../shared/models.ts'

export const EQ_NODE_NAME = 'quantumcontrol_eq'

export interface EqTarget {
  card: string
  profile: string
  nodeId: number
  nodeName: string
}

interface PipeWireObject {
  id?: number
  type?: string
  info?: { props?: Record<string, unknown> }
}

export function formatNumber(value: number): string {
  const text = value.toFixed(15)
  return text === '-0.000000000000000' ? '0.000000000000000' : text
}

export function quotePipeWire(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

export function buildFilterConfig(
  nodeName: string,
  target: EqTarget,
  chain: readonly Biquad[],
): string {
  const slots = Array.from(
    { length: EQ_SLOTS },
    (_, index) => chain[index] ?? IDENTITY_BIQUAD,
  )
  const nodes: string[] = []
  const links: string[] = []
  slots.forEach((coefficient, index) => {
    const slot = index + 1
    nodes.push(
      `          { type = builtin name = eq_${slot} label = bq_raw config = { coefficients = [ { rate = ${EQ_SAMPLE_RATE} b0 = ${formatNumber(coefficient.b0)} b1 = ${formatNumber(coefficient.b1)} b2 = ${formatNumber(coefficient.b2)} a0 = 1.0 a1 = ${formatNumber(coefficient.a1)} a2 = ${formatNumber(coefficient.a2)} } ] } }`,
    )
    if (slot < slots.length) {
      links.push(
        `          { output = "eq_${slot}:Out" input = "eq_${slot + 1}:In" }`,
      )
    }
  })
  const name = quotePipeWire(nodeName)
  const outputName = quotePipeWire(`${nodeName}.output`)
  const card = quotePipeWire(target.card)
  const profile = quotePipeWire(target.profile)
  return `context.properties = { log.level = 0 }
context.spa-libs = {
  audio.convert.* = audioconvert/libspa-audioconvert
  support.* = support/libspa-support
}
context.modules = [
  { name = libpipewire-module-rt args = { } flags = [ ifexists nofail ] }
  { name = libpipewire-module-protocol-native }
  { name = libpipewire-module-client-node }
  { name = libpipewire-module-adapter }
  { name = libpipewire-module-filter-chain
    args = {
      node.description = "Quantum Control EQ"
      media.name = "Quantum Control EQ"
      filter.graph = {
        nodes = [
${nodes.join('\n')}
        ]
        links = [
${links.join('\n')}
        ]
      }
      audio.channels = 2
      audio.position = [ FL FR ]
      capture.props = {
        node.name = ${name}
        media.class = Audio/Sink
        audio.rate = ${EQ_SAMPLE_RATE}
        filter.smart = true
        filter.smart.name = ${name}
        filter.smart.target = { alsa.card_name = ${card} device.profile.name = ${profile} }
      }
      playback.props = {
        node.name = ${outputName}
        node.passive = true
        stream.dont-remix = true
        audio.rate = ${EQ_SAMPLE_RATE}
      }
    }
  }
]
`
}

export function buildSetProps(chain: readonly Biquad[]): string {
  const slots = Array.from(
    { length: EQ_SLOTS },
    (_, index) => chain[index] ?? IDENTITY_BIQUAD,
  )
  const params = slots
    .map((coefficient, index) => {
      const slot = index + 1
      return [
        `"eq_${slot}:b0" ${formatNumber(coefficient.b0)}`,
        `"eq_${slot}:b1" ${formatNumber(coefficient.b1)}`,
        `"eq_${slot}:b2" ${formatNumber(coefficient.b2)}`,
        `"eq_${slot}:a0" 1.000000000000000`,
        `"eq_${slot}:a1" ${formatNumber(coefficient.a1)}`,
        `"eq_${slot}:a2" ${formatNumber(coefficient.a2)}`,
      ].join(' ')
    })
    .join(' ')
  return `{ params = [ ${params} ] }`
}

export function findNodeId(
  objects: readonly unknown[],
  nodeName: string,
): number | null {
  for (const raw of objects) {
    const object = raw as PipeWireObject
    if (object.type !== 'PipeWire:Interface:Node') continue
    const props = object.info?.props
    if (props?.['node.name'] === nodeName && typeof object.id === 'number') {
      return object.id
    }
  }
  return null
}

export function parseTargetOutput(
  objects: readonly unknown[],
): EqTarget | null {
  const list = objects as PipeWireObject[]
  const devices = new Map<number, { card: string; id: number }>()
  for (const object of list) {
    if (object.type !== 'PipeWire:Interface:Device') continue
    const props = object.info?.props
    if (!props) continue
    const vendor = parseHexId(props['device.vendor.id'])
    const product = parseHexId(props['device.product.id'])
    if (vendor !== 0x0ecb || product === null) continue
    const model = lookupModel(product)
    if (!model?.verified || !model.features) continue
    const card = props['alsa.card_name']
    if (typeof card !== 'string' || typeof object.id !== 'number') continue
    devices.set(object.id, { card, id: object.id })
  }
  if (devices.size === 0) return null
  const sinks: {
    id: number
    deviceId: number
    profile: string
    nodeName: string
    hasGame: boolean
  }[] = []
  for (const object of list) {
    if (object.type !== 'PipeWire:Interface:Node') continue
    const props = object.info?.props
    if (props?.['media.class'] !== 'Audio/Sink') continue
    if (
      typeof object.id !== 'number' ||
      typeof props['device.id'] !== 'number'
    ) {
      continue
    }
    if (!devices.has(props['device.id'])) continue
    const profile = props['device.profile.name']
    const nodeName = props['node.name']
    if (typeof profile !== 'string' || typeof nodeName !== 'string') {
      continue
    }
    sinks.push({
      id: object.id,
      deviceId: props['device.id'],
      profile,
      nodeName,
      hasGame: profile.includes('game'),
    })
  }
  sinks.sort((a, b) => {
    if (a.hasGame !== b.hasGame) return a.hasGame ? -1 : 1
    return a.id - b.id
  })
  const sink = sinks[0]
  if (!sink) return null
  const device = devices.get(sink.deviceId)
  if (!device) return null
  return {
    card: device.card,
    profile: sink.profile,
    nodeId: sink.id,
    nodeName: sink.nodeName,
  }
}

function parseHexId(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const parsed = Number.parseInt(value.replace(/^0x/i, ''), 16)
  return Number.isNaN(parsed) ? null : parsed
}
