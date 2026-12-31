import { describe, expect, it } from 'vitest'

import {
  buildFilterConfig,
  buildSetProps,
  EQ_NODE_NAME,
  findNodeId,
  formatNumber,
  parseTargetOutput,
  quotePipeWire,
} from '../src/main/audio/filter-config.ts'
import { EQ_SLOTS, IDENTITY_BIQUAD } from '../src/shared/eq.ts'

function device(id: number, vendor: string, product: string, card: string) {
  return {
    id,
    type: 'PipeWire:Interface:Device',
    info: {
      props: {
        'device.vendor.id': vendor,
        'device.product.id': product,
        'alsa.card_name': card,
      },
    },
  }
}

function sink(
  id: number,
  deviceId: number,
  profile: string,
  mediaClass = 'Audio/Sink',
) {
  return {
    id,
    type: 'PipeWire:Interface:Node',
    info: {
      props: {
        'media.class': mediaClass,
        'device.id': deviceId,
        'device.profile.name': profile,
        'node.name': `sink-${id}`,
      },
    },
  }
}

const quantum610Graph = [
  device(100, '0x0ecb', '0x205c', 'JBL Quantum610 Wireless'),
  sink(96, 100, 'iec958-stereo'),
  sink(45, 100, 'analog-stereo', 'Audio/Source'),
]

describe('PipeWire EQ filter config', () => {
  it('finds the verified 610 sink target and ignores other cards', () => {
    expect(parseTargetOutput(quantum610Graph)).toEqual({
      card: 'JBL Quantum610 Wireless',
      profile: 'iec958-stereo',
      nodeId: 96,
      nodeName: 'sink-96',
    })
    expect(
      parseTargetOutput([
        device(10, '0x8086', '0xa170', 'HDA Intel PCH'),
        sink(11, 10, 'analog-stereo'),
        device(20, '0x0ecb', '0x2069', 'JBL Quantum810 Wireless'),
        sink(21, 20, 'stereo-game-output'),
      ]),
    ).toBeNull()
  })

  it('prefers a game sink when a supported card exposes several', () => {
    const graph = [
      device(100, '0x0ecb', '0x205c', 'JBL Quantum610 Wireless'),
      sink(70, 100, 'stereo-chat-output'),
      sink(71, 100, 'stereo-game-output'),
    ]
    expect(parseTargetOutput(graph)).toEqual({
      card: 'JBL Quantum610 Wireless',
      profile: 'stereo-game-output',
      nodeId: 71,
      nodeName: 'sink-71',
    })
  })

  it('formats numbers without exponent notation or negative zero', () => {
    expect(formatNumber(1e-9)).toBe('0.000000001000000')
    expect(formatNumber(-0)).toBe('0.000000000000000')
    expect(formatNumber(-0.5)).toBe('-0.500000000000000')
  })

  it('quotes PipeWire strings', () => {
    expect(quotePipeWire('a"b\\c')).toBe('"a\\"b\\\\c"')
  })

  it('chains every slot and targets the headset card and profile', () => {
    const chain = Array.from({ length: EQ_SLOTS }, () => ({
      ...IDENTITY_BIQUAD,
    }))
    const config = buildFilterConfig(
      EQ_NODE_NAME,
      {
        card: 'JBL Quantum610 Wireless',
        profile: 'iec958-stereo',
        nodeId: 96,
        nodeName: 'sink-96',
      },
      chain,
    )
    expect(config.match(/label = bq_raw/g)).toHaveLength(EQ_SLOTS)
    expect(config.match(/output = "eq_/g)).toHaveLength(EQ_SLOTS - 1)
    expect(config).toContain(
      'filter.smart.target = { alsa.card_name = "JBL Quantum610 Wireless" device.profile.name = "iec958-stereo" }',
    )
    expect(config).toContain('node.name = "quantumcontrol_eq"')
    expect(config).toContain('node.name = "quantumcontrol_eq.output"')
    expect(config).toContain('audio.channels = 2')
  })

  it('serializes all six coefficients of every slot for live updates', () => {
    const props = buildSetProps(
      Array.from({ length: EQ_SLOTS }, () => ({ ...IDENTITY_BIQUAD })),
    )
    expect(props.match(/"eq_\d+:/g)).toHaveLength(EQ_SLOTS * 6)
    expect(props).toContain('"eq_1:b0" 1.000000000000000')
    expect(props).toContain('"eq_24:a0" 1.000000000000000')
  })

  it('finds a node id by name from the graph dump', () => {
    const objects = [
      {
        id: 77,
        type: 'PipeWire:Interface:Node',
        info: { props: { 'node.name': EQ_NODE_NAME } },
      },
    ]
    expect(findNodeId(objects, EQ_NODE_NAME)).toBe(77)
    expect(findNodeId(objects, 'other')).toBeNull()
    expect(findNodeId([], EQ_NODE_NAME)).toBeNull()
  })
})
