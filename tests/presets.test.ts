import { describe, expect, it } from 'vitest'

import {
  configFromPreset,
  DEFAULT_FACTORY_CONFIG,
  LIGHTING_PRESETS,
} from '../src/shared/presets.ts'
import { LIGHTING_EFFECTS, MAX_COLOURS } from '../src/shared/types.ts'

describe('lighting presets', () => {
  it('only uses supported safe effects and valid colours', () => {
    expect(LIGHTING_EFFECTS).toEqual(['solid', 'breathing', 'wave', 'glitch'])
    for (const preset of LIGHTING_PRESETS) {
      expect(LIGHTING_EFFECTS).toContain(preset.effect)
      expect(preset.colours.length).toBeGreaterThan(0)
      expect(preset.colours.length).toBeLessThanOrEqual(MAX_COLOURS)
      for (const colour of preset.colours) {
        expect(colour).toMatch(/^#[0-9a-f]{6}$/)
      }
      expect([25, 50, 75, 100]).toContain(preset.speed)
    }
  })

  it('is made of copies so editing a draft does not mutate presets', () => {
    const config = configFromPreset(LIGHTING_PRESETS[0])
    config.colours.push('#ffffff')
    expect(LIGHTING_PRESETS[0].colours).not.toContain('#ffffff')
    expect(DEFAULT_FACTORY_CONFIG.presetId).toBe('factory')
    expect(DEFAULT_FACTORY_CONFIG.colours).toEqual(['#33ffcc', '#ff00cc'])
  })

  it('keeps the factory preset identified by name', () => {
    const ids = LIGHTING_PRESETS.map(preset => preset.id)
    expect(ids).toEqual(['factory', 'dystopia', 'sniper', 'spectrum', 'glitch'])
  })
})
