import { findPreset } from '../../shared/presets.ts'
import {
  type LightingConfig,
  type LightingEffect,
  type LightingFrame,
  SIDETONE_LEVELS,
  type SidetoneLevel,
} from '../../shared/types.ts'

export const REPORT = {
  battery: 0x49,
  mute: 0x67,
  link: 0x68,
  dial: 0x62,
  lights: 0x4a,
  lightsSet: 0x4b,
  animation: 0x4c,
  frame: 0x4d,
  sidetone: 0x5c,
  sidetoneSet: 0x5d,
  serial: 0x61,
  firmware: 0x51,
} as const

export const REPORT_LENGTH = {
  battery: 2,
  mute: 2,
  link: 2,
  dial: 2,
  lights: 2,
  sidetone: 2,
  serial: 17,
  firmware: 13,
} as const

export const EFFECT_BYTE: Record<LightingEffect, number> = {
  breathing: 0,
  solid: 1,
  wave: 2,
  glitch: 3,
}

export const LOGO_ZONE = 0

export class ProtocolError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProtocolError'
  }
}

function assertReport(
  data: readonly number[],
  id: number,
  length: number,
): void {
  if (data.length !== length || data[0] !== id) {
    throw new ProtocolError(
      `Expected report 0x${id.toString(16)} with ${length} bytes`,
    )
  }
}

function flag(data: readonly number[], id: number): number {
  assertReport(data, id, REPORT_LENGTH.battery)
  const value = data[1]
  if (value !== 0 && value !== 1) {
    throw new ProtocolError(`Unexpected flag value ${value}`)
  }
  return value
}

export function parseBattery(data: readonly number[]): number {
  assertReport(data, REPORT.battery, REPORT_LENGTH.battery)
  const value = data[1]
  if (value < 0 || value > 100) {
    throw new ProtocolError(`Unexpected battery value ${value}`)
  }
  return value
}

export function parseMute(data: readonly number[]): boolean {
  return flag(data, REPORT.mute) === 0
}

export function parseLink(data: readonly number[]): boolean {
  return flag(data, REPORT.link) === 1
}

export function parseDial(data: readonly number[]): number {
  assertReport(data, REPORT.dial, REPORT_LENGTH.dial)
  const value = data[1]
  if (value < 0 || value > 16) {
    throw new ProtocolError(`Unexpected dial value ${value}`)
  }
  return value
}

export function parseLights(data: readonly number[]): boolean {
  return flag(data, REPORT.lights) === 1
}

export function parseSidetone(data: readonly number[]): SidetoneLevel {
  assertReport(data, REPORT.sidetone, REPORT_LENGTH.sidetone)
  const level = SIDETONE_LEVELS[data[1]]
  if (!level) throw new ProtocolError(`Unexpected sidetone value ${data[1]}`)
  return level
}

export function parseSerial(data: readonly number[]): string {
  assertReport(data, REPORT.serial, REPORT_LENGTH.serial)
  const end = data.indexOf(0, 1)
  const slice = data.slice(1, end === -1 ? REPORT_LENGTH.serial : end)
  return String.fromCharCode(...slice).trim()
}

export function parseFirmware(data: readonly number[]): string[] {
  assertReport(data, REPORT.firmware, REPORT_LENGTH.firmware)
  const versions: string[] = []
  for (let offset = 1; offset < REPORT_LENGTH.firmware; offset += 3) {
    const build = data[offset]
    const minor = data[offset + 1]
    const major = data[offset + 2]
    if (build === 0 && minor === 0 && major === 0) continue
    versions.push(`${major}.${minor}.${build}`)
  }
  return versions
}

export function encodeLights(on: boolean): number[] {
  return [REPORT.lightsSet, on ? 1 : 0]
}

export function encodeSidetone(level: SidetoneLevel): number[] {
  const index = SIDETONE_LEVELS.indexOf(level)
  if (index === -1) throw new ProtocolError(`Unknown sidetone level ${level}`)
  return [REPORT.sidetoneSet, index]
}

export function parseHexColour(colour: string): [number, number, number] {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour)
  if (!match) throw new ProtocolError(`Invalid colour ${colour}`)
  return [
    Number.parseInt(match[1], 16),
    Number.parseInt(match[2], 16),
    Number.parseInt(match[3], 16),
  ]
}

export function ledDrive(channel: number, brightness: number): number {
  const level = Math.min(100, Math.max(0, brightness)) / 100
  return Math.round(channel * level ** 2.2)
}

export function speedByte(speed: number): number {
  return 125 - Math.min(100, Math.max(25, Math.round(speed)))
}

export function buildLightingFrames(config: LightingConfig): LightingFrame[] {
  if (!config.presetId) {
    const count = config.colours.length
    return config.colours.map((colour, index) => ({
      colour,
      effect: config.effect,
      segment: Math.floor((index * 10) / count),
    }))
  }
  const preset = findPreset(config.presetId)
  if (preset?.frames) return preset.frames
  const count = config.colours.length
  return config.colours.map((colour, index) => ({
    colour,
    effect: config.effect,
    segment: Math.floor((index * 10) / count),
  }))
}

export function encodeLightingAnimation(
  config: LightingConfig,
  zone = LOGO_ZONE,
): number[] {
  const frames = buildLightingFrames(config)
  if (frames.length < 1 || frames.length > 10) {
    throw new ProtocolError(`Invalid lighting frame count ${frames.length}`)
  }
  return [REPORT.animation, zone, speedByte(config.speed), frames.length]
}

export function encodeLightingFrames(
  config: LightingConfig,
  zone = LOGO_ZONE,
): number[][] {
  const frames = buildLightingFrames(config)
  if (frames.length < 1 || frames.length > 10) {
    throw new ProtocolError(`Invalid lighting frame count ${frames.length}`)
  }
  return frames.map((frame, index) => {
    const [red, green, blue] = parseHexColour(frame.colour)
    const effect = EFFECT_BYTE[frame.effect]
    if (effect === undefined) {
      throw new ProtocolError(`Unsupported effect ${frame.effect}`)
    }
    const dim = frame.effect === 'solid' ? config.brightness : 100
    return [
      REPORT.frame,
      zone,
      index,
      ledDrive(red, dim),
      ledDrive(green, dim),
      ledDrive(blue, dim),
      effect,
      frame.segment,
    ]
  })
}
