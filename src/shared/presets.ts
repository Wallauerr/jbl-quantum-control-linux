import type { LightingConfig, LightingPreset } from './types.ts'

export const LIGHTING_PRESETS: readonly LightingPreset[] = [
  {
    id: 'factory',
    nameKey: 'presets.factory',
    effect: 'wave',
    speed: 100,
    brightness: 100,
    colours: ['#33ffcc', '#ff00cc'],
    frames: [
      { colour: '#33ffcc', effect: 'wave', segment: 0 },
      { colour: '#33ffcc', effect: 'wave', segment: 2 },
      { colour: '#ff00cc', effect: 'wave', segment: 4 },
      { colour: '#33ffcc', effect: 'wave', segment: 6 },
      { colour: '#33ffcc', effect: 'wave', segment: 8 },
    ],
  },
  {
    id: 'dystopia',
    nameKey: 'presets.dystopia',
    effect: 'breathing',
    speed: 100,
    brightness: 100,
    colours: ['#ff1900', '#ff7f00'],
    frames: [
      { colour: '#ff1900', effect: 'breathing', segment: 0 },
      { colour: '#ff7f00', effect: 'breathing', segment: 5 },
    ],
  },
  {
    id: 'sniper',
    nameKey: 'presets.sniper',
    effect: 'breathing',
    speed: 100,
    brightness: 100,
    colours: ['#4d8000', '#000000', '#008049'],
    frames: [
      { colour: '#4d8000', effect: 'breathing', segment: 0 },
      { colour: '#000000', effect: 'breathing', segment: 4 },
      { colour: '#008049', effect: 'breathing', segment: 7 },
    ],
  },
  {
    id: 'spectrum',
    nameKey: 'presets.spectrum',
    effect: 'breathing',
    speed: 50,
    brightness: 100,
    colours: ['#1eff00', '#ff0000', '#bf0086', '#3300ff', '#00ffff'],
    frames: [
      { colour: '#1eff00', effect: 'breathing', segment: 0 },
      { colour: '#ff0000', effect: 'breathing', segment: 2 },
      { colour: '#bf0086', effect: 'breathing', segment: 4 },
      { colour: '#3300ff', effect: 'breathing', segment: 6 },
      { colour: '#00ffff', effect: 'breathing', segment: 8 },
    ],
  },
  {
    id: 'glitch',
    nameKey: 'presets.glitch',
    effect: 'glitch',
    speed: 100,
    brightness: 100,
    colours: ['#8000ff', '#00ffff', '#ff0080'],
  },
]

export function findPreset(id: string): LightingPreset | undefined {
  return LIGHTING_PRESETS.find(preset => preset.id === id)
}

export function configFromPreset(preset: LightingPreset): LightingConfig {
  return {
    presetId: preset.id,
    effect: preset.effect,
    speed: preset.speed,
    brightness: preset.brightness,
    colours: [...preset.colours],
  }
}

export const DEFAULT_FACTORY_CONFIG = configFromPreset(LIGHTING_PRESETS[0])
