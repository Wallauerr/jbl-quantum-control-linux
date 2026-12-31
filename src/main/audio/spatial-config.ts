import {
  bellBiquad,
  EQ_SAMPLE_RATE,
  JBL_610_TUNING,
  peakGainDb,
} from '../../shared/eq.ts'
import { formatNumber, quotePipeWire } from './filter-config.ts'
import { HX3D_SAMPLE_RATE, SPATIAL_SPEAKERS } from './hx3d.ts'

export const SPATIAL_NODE_NAME = 'quantumcontrol_spatial'

const DESCRIPTION = 'Quantum Control Quantum Spatial 7.1'
const POSITIONS = 'FL FR FC LFE RL RR SL SR'
const BLOCKSIZE = 256
const TAILSIZE = 4096
const LATENCY = '1024/48000'

export function spatialTuningHeadroom(): number {
  const filters = JBL_610_TUNING.map(band => bellBiquad(band, HX3D_SAMPLE_RATE))
  const peak = peakGainDb(filters, HX3D_SAMPLE_RATE)
  return 10 ** (-Math.max(0, peak) / 20)
}

export function buildSpatialConfig(
  nodeName: string,
  targetNodeName: string,
  wavPath: string,
): string {
  const wav = quotePipeWire(wavPath)
  const nodes: string[] = []
  const links: string[] = []
  const addNode = (line: string): void => {
    nodes.push(`          ${line}`)
  }
  const addLink = (output: string, input: string): void => {
    links.push(`          { output = "${output}" input = "${input}" }`)
  }

  SPATIAL_SPEAKERS.forEach((speaker, index) => {
    const slot = index + 1
    if (speaker.channel !== 'LFE') {
      addNode(`{ type = builtin label = copy name = in${speaker.channel} }`)
    }
    const source = speaker.channel === 'LFE' ? 'lfeHp' : `in${speaker.channel}`
    const ears: readonly [string, number][] = [
      ['L', 0],
      ['R', 1],
    ]
    for (const [side, ear] of ears) {
      const wavChannel = index * 2 + ear
      addNode(
        `{ type = builtin label = convolver name = cv${speaker.channel}${side} config = { filename = ${wav} channel = ${wavChannel} blocksize = ${BLOCKSIZE} tailsize = ${TAILSIZE} } }`,
      )
      addLink(`${source}:Out`, `cv${speaker.channel}${side}:In`)
      addLink(`cv${speaker.channel}${side}:Out`, `hrtf${side}:In ${slot}`)
    }
  })

  addNode(
    `{ type = builtin label = bq_highpass name = lfeHp control = { "Freq" = 15.0 "Q" = ${Math.SQRT1_2.toFixed(4)} } }`,
  )

  const mixerGains = SPATIAL_SPEAKERS.map(
    (_, index) => `"Gain ${index + 1}" = 1.00`,
  ).join(' ')
  addNode(
    `{ type = builtin label = mixer name = hrtfL control = { ${mixerGains} } }`,
  )
  addNode(
    `{ type = builtin label = mixer name = hrtfR control = { ${mixerGains} } }`,
  )

  const tuning = JBL_610_TUNING.map(band => bellBiquad(band, EQ_SAMPLE_RATE))
  const headroom = spatialTuningHeadroom()
  for (const side of ['L', 'R']) {
    tuning.forEach((coefficient, index) => {
      const slot = index + 1
      addNode(
        `{ type = builtin name = eq${side}${slot} label = bq_raw config = { coefficients = [ { rate = ${EQ_SAMPLE_RATE} b0 = ${formatNumber(coefficient.b0)} b1 = ${formatNumber(coefficient.b1)} b2 = ${formatNumber(coefficient.b2)} a0 = 1.0 a1 = ${formatNumber(coefficient.a1)} a2 = ${formatNumber(coefficient.a2)} } ] } }`,
      )
      const previous = slot === 1 ? `hrtf${side}` : `eq${side}${slot - 1}`
      addLink(`${previous}:Out`, `eq${side}${slot}:In`)
    })
    addNode(
      `{ type = builtin label = mixer name = out${side} control = { "Gain 1" = ${formatNumber(headroom)} } }`,
    )
    addLink(`eq${side}${tuning.length}:Out`, `out${side}:In 1`)
  }

  const inputs = SPATIAL_SPEAKERS.map(speaker =>
    speaker.channel === 'LFE' ? '"lfeHp:In"' : `"in${speaker.channel}:In"`,
  ).join(' ')
  const name = quotePipeWire(nodeName)
  const outputName = quotePipeWire(`${nodeName}.output`)
  const description = quotePipeWire(DESCRIPTION)
  const target = quotePipeWire(targetNodeName)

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
      node.description = ${description}
      media.name = ${description}
      filter.graph = {
        nodes = [
${nodes.join('\n')}
        ]
        links = [
${links.join('\n')}
        ]
        inputs = [ ${inputs} ]
        outputs = [ "outL:Out" "outR:Out" ]
      }
      capture.props = {
        node.name = ${name}
        media.class = Audio/Sink
        audio.rate = ${HX3D_SAMPLE_RATE}
        audio.channels = ${SPATIAL_SPEAKERS.length}
        audio.position = [ ${POSITIONS} ]
        node.latency = ${LATENCY}
        channelmix.upmix = false
      }
      playback.props = {
        node.name = ${outputName}
        node.passive = true
        node.latency = ${LATENCY}
        audio.rate = ${HX3D_SAMPLE_RATE}
        audio.channels = 2
        audio.position = [ FL FR ]
        stream.dont-remix = true
        target.object = ${target}
        node.dont-fallback = true
        node.dont-reconnect = true
      }
    }
  }
]
`
}

export function findDefaultSinkName(
  objects: readonly unknown[],
): string | null {
  for (const raw of objects) {
    const object = raw as {
      type?: string
      props?: Record<string, unknown>
      info?: { props?: Record<string, unknown> }
      metadata?: unknown
    }
    if (object.type !== 'PipeWire:Interface:Metadata') continue
    const props = object.props ?? object.info?.props
    if (props?.['metadata.name'] !== 'default') continue
    if (!Array.isArray(object.metadata)) continue
    for (const entry of object.metadata) {
      const item = entry as {
        key?: string
        value?: { name?: unknown }
      }
      if (item.key === 'default.audio.sink') {
        return typeof item.value?.name === 'string' ? item.value.name : null
      }
    }
  }
  return null
}
