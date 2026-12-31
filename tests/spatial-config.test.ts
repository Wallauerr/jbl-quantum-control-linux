import { describe, expect, it } from 'vitest'

import {
  buildSpatialConfig,
  findDefaultSinkName,
  SPATIAL_NODE_NAME,
  spatialTuningHeadroom,
} from '../src/main/audio/spatial-config.ts'

describe('PipeWire Quantum Spatial config', () => {
  it('renders all eight speakers through sixteen binaural convolvers', () => {
    const config = buildSpatialConfig(
      SPATIAL_NODE_NAME,
      'headset_sink',
      '/run/spatial.wav',
    )
    expect(config.match(/label = convolver/g)).toHaveLength(16)
    expect(config).toContain('audio.position = [ FL FR FC LFE RL RR SL SR ]')
    expect(config).toContain(
      'inputs = [ "inFL:In" "inFR:In" "inFC:In" "lfeHp:In" "inRL:In" "inRR:In" "inSL:In" "inSR:In" ]',
    )
    expect(config).toContain(
      'name = cvSRL config = { filename = "/run/spatial.wav" channel = 14 blocksize = 256 tailsize = 4096 }',
    )
    expect(config).toContain(
      'name = cvSRR config = { filename = "/run/spatial.wav" channel = 15 blocksize = 256 tailsize = 4096 }',
    )
    expect(config.match(/input = "hrtfL:In /g)).toHaveLength(8)
    expect(config.match(/input = "hrtfR:In /g)).toHaveLength(8)
    expect(config).toContain('{ output = "lfeHp:Out" input = "cvLFEL:In" }')
    expect(config).toContain('{ output = "lfeHp:Out" input = "cvLFER:In" }')
  })

  it('applies the Quantum 610 driver tuning after the binaural mix', () => {
    const config = buildSpatialConfig(
      SPATIAL_NODE_NAME,
      'headset',
      '/tmp/spatial.wav',
    )
    expect(config.match(/label = bq_raw/g)).toHaveLength(6)
    expect(config.match(/label = bq_highpass/g)).toHaveLength(1)
    expect(config).toContain('"Freq" = 15.0 "Q" = 0.7071')
    expect(config).toContain('{ output = "hrtfL:Out" input = "eqL1:In" }')
    expect(config).toContain('{ output = "hrtfR:Out" input = "eqR1:In" }')
    expect(config).toContain('{ output = "eqL3:Out" input = "outL:In 1" }')
    expect(config).toContain('{ output = "eqR3:Out" input = "outR:In 1" }')
    expect(spatialTuningHeadroom()).toBeGreaterThan(0)
    expect(spatialTuningHeadroom()).toBeLessThanOrEqual(1)
  })

  it('targets the headset sink and keeps stereo in the front channels', () => {
    const config = buildSpatialConfig(
      SPATIAL_NODE_NAME,
      'alsa_output.usb-headset',
      '/tmp/spatial.wav',
    )
    expect(config).toContain('node.name = "quantumcontrol_spatial"')
    expect(config).toContain('node.name = "quantumcontrol_spatial.output"')
    expect(config).toContain('target.object = "alsa_output.usb-headset"')
    expect(config).toContain('channelmix.upmix = false')
    expect(config).toContain('node.dont-fallback = true')
    expect(config).toContain('node.dont-reconnect = true')
    expect(config).toContain('audio.channels = 8')
    expect(config).toContain('audio.channels = 2')
    expect(config).toContain('node.latency = 1024/48000')
  })

  it('reads the current default sink from the PipeWire metadata', () => {
    const graph = [
      {
        type: 'PipeWire:Interface:Metadata',
        info: { props: { 'metadata.name': 'default' } },
        metadata: [
          {
            key: 'default.audio.sink',
            value: { name: 'quantumcontrol_spatial' },
          },
        ],
      },
    ]
    expect(findDefaultSinkName(graph)).toBe('quantumcontrol_spatial')
    const currentGraph = [
      {
        type: 'PipeWire:Interface:Metadata',
        props: { 'metadata.name': 'default' },
        metadata: [
          {
            key: 'default.audio.sink',
            value: { name: 'alsa_output.headset' },
          },
        ],
      },
    ]
    expect(findDefaultSinkName(currentGraph)).toBe('alsa_output.headset')
    expect(findDefaultSinkName([])).toBeNull()
  })
})
