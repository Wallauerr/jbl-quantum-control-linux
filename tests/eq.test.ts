import { describe, expect, it } from 'vitest'

import {
  activeEqBands,
  bandsResponseDb,
  bellBiquad,
  biquadMagnitudeDb,
  CUSTOM_PROFILE_ID,
  DEFAULT_EQ_CONFIG,
  EQ_PROFILES,
  type EqConfig,
  eqChainCoefficients,
  eqResponseDb,
  findEqProfile,
  IDENTITY_BIQUAD,
  JBL_610_TUNING,
  peakGainDb,
  profileGains,
} from '../src/shared/eq.ts'

const RATE = 48000

function config(patch: Partial<EqConfig>): EqConfig {
  return {
    ...DEFAULT_EQ_CONFIG,
    customGains: [...DEFAULT_EQ_CONFIG.customGains],
    ...patch,
  }
}

describe('EQ profiles and corrections', () => {
  it('ships the 19 profiles with flat first and valid ten-band gains', () => {
    expect(EQ_PROFILES).toHaveLength(19)
    expect(EQ_PROFILES[0].name).toBe('Flat')
    expect(EQ_PROFILES[0].gains.every(gain => gain === 0)).toBe(true)
    const ids = new Set<string>()
    for (const profile of EQ_PROFILES) {
      expect(ids.has(profile.id)).toBe(false)
      ids.add(profile.id)
      expect(profile.gains).toHaveLength(10)
      expect(Math.max(...profile.gains.map(Math.abs))).toBeLessThanOrEqual(12)
    }
    expect(findEqProfile('cs2')?.name).toBe('CS2')
    expect(findEqProfile('nope')).toBeUndefined()
  })

  it('uses custom gains for the custom profile and falls back to Flat', () => {
    const custom = config({
      profileId: CUSTOM_PROFILE_ID,
      customGains: [6, 0, 0, 0, 0, 0, 0, 0, 0, -3],
    })
    expect(profileGains(custom)).toEqual([6, 0, 0, 0, 0, 0, 0, 0, 0, -3])
    expect(profileGains(config({ profileId: 'missing' }))).toEqual(
      EQ_PROFILES[0].gains,
    )
  })

  it('applies the JBL 610 tuning only when selected', () => {
    const off = config({ correction: 'off' })
    const on = config({ correction: 'jbl610' })
    expect(activeEqBands(off)).toEqual([])
    expect(activeEqBands(on)).toEqual([...JBL_610_TUNING])
    const response = bandsResponseDb(JBL_610_TUNING, [360, 2000, 13000])
    expect(response[0]).toBeCloseTo(3.5, 1)
    expect(response[2]).toBeCloseTo(5, 1)
    expect(Math.abs(response[1] + 2)).toBeLessThan(0.2)
  })

  it('can suppress the 610 correction when the spatial chain applies it', () => {
    const on = config({ correction: 'jbl610' })
    const flat = eqChainCoefficients(on, 24, RATE, true)
    const off = eqChainCoefficients(config({ correction: 'off' }), 24, RATE)
    expect(flat).toEqual(off)
  })

  it('computes a flat response for Flat without correction', () => {
    const response = eqResponseDb(
      config({ correction: 'off' }),
      [20, 100, 1000, 10000, 20000],
    )
    for (const db of response) expect(Math.abs(db)).toBeLessThan(1e-9)
  })
})

describe('EQ biquad math and chain', () => {
  it('hits the requested gain at the bell centre', () => {
    const biquad = bellBiquad({ freq: 1000, gainDb: 6, q: 1 })
    expect(biquadMagnitudeDb(biquad, 1000, RATE)).toBeCloseTo(6, 4)
    expect(Math.abs(biquadMagnitudeDb(biquad, 20, RATE))).toBeLessThan(0.1)
  })

  it('turns down headroom so a boosting chain never exceeds 0 dB', () => {
    const boosting = config({
      correction: 'jbl610',
      profileId: 'bassboost',
    })
    const chain = eqChainCoefficients(boosting)
    expect(chain).toHaveLength(24)
    expect(chain[23].b0).toBeLessThan(1)
    expect(chain[23].b1).toBe(0)
    expect(chain[23].b2).toBe(0)
    const filters = chain.map(coeff => ({
      ...coeff,
    }))
    const peak = peakGainDb(filters)
    expect(peak).toBeLessThanOrEqual(0.01)
    expect(
      peakGainDb(eqChainCoefficients(config({ correction: 'off' }))),
    ).toBeLessThan(0.001)
  })

  it('leaves unused slots as identity', () => {
    const flatOff = eqChainCoefficients(config({ correction: 'off' }))
    expect(flatOff).toHaveLength(24)
    for (const slot of flatOff) expect(slot).toEqual(IDENTITY_BIQUAD)

    const custom = eqChainCoefficients(
      config({
        correction: 'off',
        profileId: CUSTOM_PROFILE_ID,
        customGains: [6, 0, 0, 0, 0, 0, 0, 0, 0, -3],
      }),
    )
    expect(custom[0]).not.toEqual(IDENTITY_BIQUAD)
    expect(custom[1]).not.toEqual(IDENTITY_BIQUAD)
    expect(custom[2]).toEqual(IDENTITY_BIQUAD)
    expect(custom[23]).not.toEqual(IDENTITY_BIQUAD)
  })
})
