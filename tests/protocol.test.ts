import { describe, expect, it } from 'vitest'

import {
  buildLightingFrames,
  EFFECT_BYTE,
  encodeLightingAnimation,
  encodeLightingFrames,
  encodeLights,
  encodeSidetone,
  ledDrive,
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
  speedByte,
} from '../src/main/hardware/protocol.ts'
import { configFromPreset, findPreset } from '../src/shared/presets.ts'

describe('device report parsing', () => {
  it('reads battery percentage from the exact report', () => {
    expect(parseBattery([0x49, 0x5a])).toBe(90)
    expect(parseBattery([0x49, 0x00])).toBe(0)
    expect(parseBattery([0x49, 0x64])).toBe(100)
  })

  it('rejects report ID fallback and out-of-range values', () => {
    expect(() => parseBattery([0x61, 0x4d])).toThrow(ProtocolError)
    expect(() => parseBattery([0x49, 0x65])).toThrow(ProtocolError)
    expect(() => parseBattery([0x49])).toThrow(ProtocolError)
  })

  it('maps mic mute and wireless link flags', () => {
    expect(parseMute([0x67, 0x00])).toBe(true)
    expect(parseMute([0x67, 0x01])).toBe(false)
    expect(parseLink([0x68, 0x00])).toBe(false)
    expect(parseLink([0x68, 0x01])).toBe(true)
    expect(() => parseLink([0x68, 0x02])).toThrow(ProtocolError)
  })

  it('reads game/chat balance and lights state', () => {
    expect(parseDial([0x62, 0x00])).toBe(0)
    expect(parseDial([0x62, 0x10])).toBe(16)
    expect(() => parseDial([0x62, 0x11])).toThrow(ProtocolError)
    expect(parseLights([0x4a, 0x01])).toBe(true)
    expect(parseLights([0x4a, 0x00])).toBe(false)
  })

  it('maps sidetone levels', () => {
    expect(parseSidetone([0x5c, 0x00])).toBe('off')
    expect(parseSidetone([0x5c, 0x01])).toBe('low')
    expect(parseSidetone([0x5c, 0x02])).toBe('mid')
    expect(parseSidetone([0x5c, 0x03])).toBe('high')
    expect(() => parseSidetone([0x5c, 0x04])).toThrow(ProtocolError)
  })

  it('decodes the serial string and trims padding', () => {
    const raw = [
      0x61,
      ...Array.from('MM0170-LO0109239', char => char.charCodeAt(0)),
    ]
    expect(parseSerial(raw)).toBe('MM0170-LO0109239')
    const padded = [
      0x61,
      ...Array.from('ABC', char => char.charCodeAt(0)),
      ...Array(13).fill(0),
    ]
    expect(parseSerial(padded)).toBe('ABC')
  })

  it('decodes firmware groups and skips empty slots', () => {
    expect(
      parseFirmware([
        0x51, 0x02, 0x09, 0x01, 0x02, 0x09, 0x01, 0, 0, 0, 0, 0, 0,
      ]),
    ).toEqual(['1.9.2', '1.9.2'])
    expect(parseFirmware([0x51, ...Array(12).fill(0)])).toEqual([])
  })
})

describe('feature report encoding', () => {
  it('encodes light power and sidetone writes', () => {
    expect(encodeLights(false)).toEqual([0x4b, 0])
    expect(encodeLights(true)).toEqual([0x4b, 1])
    expect(encodeSidetone('off')).toEqual([0x5d, 0])
    expect(encodeSidetone('low')).toEqual([0x5d, 1])
    expect(encodeSidetone('mid')).toEqual([0x5d, 2])
    expect(encodeSidetone('high')).toEqual([0x5d, 3])
  })

  it('maps higher user speed to a shorter device period', () => {
    expect(speedByte(25)).toBe(100)
    expect(speedByte(50)).toBe(75)
    expect(speedByte(75)).toBe(50)
    expect(speedByte(100)).toBe(25)
    expect(speedByte(10)).toBe(100)
    expect(speedByte(200)).toBe(25)
  })

  it('dims solid colours with the LED drive curve', () => {
    expect(ledDrive(255, 100)).toBe(255)
    expect(ledDrive(0, 50)).toBe(0)
    expect(ledDrive(255, 50)).toBe(55)
    expect(ledDrive(255, 0)).toBe(0)
  })

  it('builds evenly spread segments for custom palettes', () => {
    const two = {
      presetId: null,
      effect: 'solid' as const,
      speed: 50,
      brightness: 100,
      colours: ['#ff0000', '#0000ff'],
    }
    expect(buildLightingFrames(two).map(frame => frame.segment)).toEqual([0, 5])
    const three = { ...two, colours: ['#ff0000', '#00ff00', '#0000ff'] }
    expect(buildLightingFrames(three).map(frame => frame.segment)).toEqual([
      0, 3, 6,
    ])
  })

  it('keeps preset keyframes and uses the vendor layout', () => {
    const factory = findPreset('factory')
    if (!factory) throw new Error('missing factory preset')
    expect(factory.frames?.map(frame => frame.segment)).toEqual([0, 2, 4, 6, 8])
    const config = configFromPreset(factory)
    expect(encodeLightingAnimation(config)).toEqual([
      REPORT.animation,
      0,
      25,
      5,
    ])
    const frames = encodeLightingFrames(config)
    expect(frames).toHaveLength(5)
    expect(frames[0]).toEqual([0x4d, 0, 0, 51, 255, 204, EFFECT_BYTE.wave, 0])
    expect(frames[2]).toEqual([0x4d, 0, 2, 255, 0, 204, EFFECT_BYTE.wave, 4])
  })

  it('encodes solid brightness only for the solid effect', () => {
    const solid = {
      presetId: null,
      effect: 'solid' as const,
      speed: 100,
      brightness: 50,
      colours: ['#ff0000'],
    }
    expect(encodeLightingFrames(solid)[0]).toEqual([
      0x4d,
      0,
      0,
      55,
      0,
      0,
      EFFECT_BYTE.solid,
      0,
    ])
    const breathing = { ...solid, effect: 'breathing' as const }
    expect(encodeLightingFrames(breathing)[0]).toEqual([
      0x4d,
      0,
      0,
      255,
      0,
      0,
      EFFECT_BYTE.breathing,
      0,
    ])
  })

  it('encodes the glitch preset with safe effect byte', () => {
    const config = presetConfig('glitch')
    expect(encodeLightingAnimation(config)).toEqual([0x4c, 0, 25, 3])
    const frames = encodeLightingFrames(config)
    expect(frames.map(frame => frame[6])).toEqual([3, 3, 3])
    expect(frames.map(frame => frame[7])).toEqual([0, 3, 6])
    expect(frames[0].slice(3, 6)).toEqual([128, 0, 255])
  })
})

function presetConfig(id: string) {
  const preset = findPreset(id)
  if (!preset) throw new Error(`missing preset ${id}`)
  return configFromPreset(preset)
}
