export const EQ_PROFILE_FREQS = [
  31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
] as const

export const EQ_PROFILE_Q = 1
export const EQ_SAMPLE_RATE = 48000
export const EQ_SLOTS = 24
export const EQ_MIN_GAIN = -12
export const EQ_MAX_GAIN = 12
export const CUSTOM_PROFILE_ID = 'custom'

export const EQ_CORRECTIONS = ['off', 'jbl610'] as const

export type EqCorrection = (typeof EQ_CORRECTIONS)[number]

export interface EqBand {
  freq: number
  gainDb: number
  q: number
}

export interface EqProfile {
  id: string
  name: string
  gains: readonly number[]
}

export interface EqConfig {
  enabled: boolean
  profileId: string
  correction: EqCorrection
  customGains: number[]
}

export type EqStatus = 'off' | 'starting' | 'running' | 'error'

export interface EqSnapshot {
  config: EqConfig
  status: EqStatus
  error: string | null
}

export interface Biquad {
  b0: number
  b1: number
  b2: number
  a1: number
  a2: number
}

export const IDENTITY_BIQUAD: Biquad = {
  b0: 1,
  b1: 0,
  b2: 0,
  a1: 0,
  a2: 0,
}

export const JBL_610_TUNING: readonly EqBand[] = [
  { freq: 360, gainDb: 3.5, q: 2.5 },
  { freq: 2000, gainDb: -2, q: 1.4 },
  { freq: 13000, gainDb: 5, q: 0.8 },
]

export const EQ_PROFILES: readonly EqProfile[] = [
  { id: 'flat', name: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  {
    id: 'bassboost',
    name: 'Bass Boost',
    gains: [6, 6, 4, 2, 0, 0, 0, 2, 1, 0],
  },
  {
    id: 'cinematic',
    name: 'Cinematic',
    gains: [4, 3, 2, 0, -1, 1, 2, -1, -2, -2],
  },
  { id: 'fps', name: 'FPS', gains: [-5, -3, -1, 0, -1, 1, 4, 2, -1, 0] },
  { id: 'moba', name: 'MOBA', gains: [3, 4, 2, 1, -1, -1, 1, 2, -3, -3] },
  { id: 'rpg', name: 'RPG', gains: [3, 3, 3, 0, -2, -2, -2, 1, 2, -2] },
  {
    id: 'apexlegends',
    name: 'Apex Legends',
    gains: [-6, 3, 2, -3, 2, 1, 2, 4, 1, -4],
  },
  {
    id: 'cs2',
    name: 'CS2',
    gains: [-6, -4, -3, -2, 2, 3, 4, 4, 3, 0],
  },
  {
    id: 'dota2',
    name: 'Dota 2',
    gains: [4, 3, 1, -4, -1, 3, 4, 1, 3, -4],
  },
  {
    id: 'escapefromtarkov',
    name: 'Escape from Tarkov',
    gains: [-4, 3, -3, 6, 3, 1, 3, 6, 2, 1],
  },
  {
    id: 'fortnite',
    name: 'Fortnite',
    gains: [-4, 3, 2, -3, -4, 3, 3, 4, 2, -4],
  },
  { id: 'gta5', name: 'GTA 5', gains: [-1, 1, 2, -3, 3, 4, 3, 3, 2, -2] },
  {
    id: 'leagueoflegends',
    name: 'League of Legends',
    gains: [2, 3, 1, -3, -4, 1, 2, 4, 1, -3],
  },
  {
    id: 'ln3immersion',
    name: 'LN3 Immersion',
    gains: [4, 5, 4, 1, -3, -2, 1, 3, 1, -2],
  },
  {
    id: 'ln3thrill',
    name: 'LN3 Thrill',
    gains: [1, 0, -1, -5, 2, 1, 3, 4, 2, 1],
  },
  {
    id: 'overwatch2',
    name: 'Overwatch 2',
    gains: [2, 2, -4, 2, -6, 4, 6, 5, 2, -4],
  },
  {
    id: 'pubg',
    name: 'PUBG',
    gains: [-1, -2, -1, -1, 2, 3, 0, 5, 4, -2],
  },
  {
    id: 'valorant',
    name: 'Valorant',
    gains: [-3, 4, 3, -2, -1, 1, 3, 4, 1, -4],
  },
  {
    id: 'wow',
    name: 'WoW',
    gains: [3, 2, 2, -1, -2, -1, 1, 3, -2, -2],
  },
]

export const DEFAULT_EQ_CONFIG: EqConfig = {
  enabled: false,
  profileId: 'flat',
  correction: 'jbl610',
  customGains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
}

export function findEqProfile(id: string): EqProfile | undefined {
  return EQ_PROFILES.find(profile => profile.id === id)
}

export function profileGains(config: EqConfig): number[] {
  if (config.profileId === CUSTOM_PROFILE_ID) {
    const gains = config.customGains.slice(0, EQ_PROFILE_FREQS.length)
    while (gains.length < EQ_PROFILE_FREQS.length) gains.push(0)
    return gains
  }
  const profile = findEqProfile(config.profileId) ?? EQ_PROFILES[0]
  return [...profile.gains]
}

export function activeEqBands(config: EqConfig): EqBand[] {
  const bands: EqBand[] = []
  if (config.correction === 'jbl610') {
    bands.push(...JBL_610_TUNING)
  }
  const gains = profileGains(config)
  EQ_PROFILE_FREQS.forEach((freq, index) => {
    const gainDb = gains[index] ?? 0
    if (gainDb !== 0) {
      bands.push({ freq, gainDb, q: EQ_PROFILE_Q })
    }
  })
  return bands
}

export function bellBiquad(band: EqBand, rate = EQ_SAMPLE_RATE): Biquad {
  const w0 = (2 * Math.PI * band.freq) / rate
  const sin = Math.sin(w0)
  const cos = Math.cos(w0)
  const alpha = sin / (2 * band.q)
  const a = 10 ** (band.gainDb / 40)
  const b0 = 1 + alpha * a
  const b1 = -2 * cos
  const b2 = 1 - alpha * a
  const a0 = 1 + alpha / a
  const a1 = -2 * cos
  const a2 = 1 - alpha / a
  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0,
  }
}

export function biquadMagnitudeDb(
  biquad: Biquad,
  freq: number,
  rate = EQ_SAMPLE_RATE,
): number {
  const w = (2 * Math.PI * freq) / rate
  const s1 = Math.sin(w)
  const c1 = Math.cos(w)
  const s2 = Math.sin(2 * w)
  const c2 = Math.cos(2 * w)
  const numRe = biquad.b0 + biquad.b1 * c1 + biquad.b2 * c2
  const numIm = -(biquad.b1 * s1 + biquad.b2 * s2)
  const denRe = 1 + biquad.a1 * c1 + biquad.a2 * c2
  const denIm = -(biquad.a1 * s1 + biquad.a2 * s2)
  const num = numRe * numRe + numIm * numIm
  const den = denRe * denRe + denIm * denIm
  return 10 * Math.log10(num / den)
}

export function bandsResponseDb(
  bands: readonly EqBand[],
  freqs: readonly number[],
  rate = EQ_SAMPLE_RATE,
): number[] {
  const filters = bands.map(band => bellBiquad(band, rate))
  return freqs.map(freq => responseAt(filters, freq, rate))
}

export function eqResponseDb(
  config: EqConfig,
  freqs: readonly number[],
  rate = EQ_SAMPLE_RATE,
): number[] {
  return bandsResponseDb(activeEqBands(config), freqs, rate)
}

export function peakGainDb(
  biquads: readonly Biquad[],
  rate = EQ_SAMPLE_RATE,
): number {
  const points = 512
  const lo = Math.log(20)
  const hi = Math.log(Math.min(20_000, (rate / 2) * 0.999))
  let peak = Number.NEGATIVE_INFINITY
  for (let i = 0; i < points; i++) {
    const freq = Math.exp(lo + ((hi - lo) * i) / (points - 1))
    peak = Math.max(peak, responseAt(biquads, freq, rate))
  }
  return peak
}

export function eqChainCoefficients(
  config: EqConfig,
  slots = EQ_SLOTS,
  rate = EQ_SAMPLE_RATE,
  suppressCorrection = false,
): Biquad[] {
  const chain: Biquad[] = Array.from({ length: slots }, () => ({
    ...IDENTITY_BIQUAD,
  }))
  const effective = suppressCorrection
    ? { ...config, correction: 'off' as const }
    : config
  const filters = activeEqBands(effective)
    .slice(0, slots - 1)
    .map(band => bellBiquad(band, rate))
  filters.forEach((filter, index) => {
    chain[index] = filter
  })
  const headroom = peakGainDb(filters, rate)
  if (headroom > 0.01) {
    chain[slots - 1] = {
      ...IDENTITY_BIQUAD,
      b0: 10 ** (-headroom / 20),
    }
  }
  return chain
}

function responseAt(
  biquads: readonly Biquad[],
  freq: number,
  rate: number,
): number {
  let total = 0
  for (const biquad of biquads) {
    total += biquadMagnitudeDb(biquad, freq, rate)
  }
  return total
}
