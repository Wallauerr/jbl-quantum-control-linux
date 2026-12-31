export const LIGHTING_EFFECTS = [
  'solid',
  'breathing',
  'wave',
  'glitch',
] as const

export type LightingEffect = (typeof LIGHTING_EFFECTS)[number]

export const LIGHTING_SPEEDS = [25, 50, 75, 100] as const

export const MAX_COLOURS = 5

export const SIDETONE_LEVELS = ['off', 'low', 'mid', 'high'] as const

export type SidetoneLevel = (typeof SIDETONE_LEVELS)[number]

export interface LightingConfig {
  presetId: string | null
  effect: LightingEffect
  speed: number
  brightness: number
  colours: string[]
}

export interface LightingFrame {
  colour: string
  effect: LightingEffect
  segment: number
}

export interface LightingPreset {
  id: string
  nameKey: string
  effect: LightingEffect
  speed: number
  brightness: number
  colours: string[]
  frames?: LightingFrame[]
}

export type ConnectionState =
  | 'no-dongle'
  | 'no-access'
  | 'unverified'
  | 'headset-off'
  | 'ready'

export interface HeadsetStatus {
  connected: boolean
  battery: number | null
  micMuted: boolean | null
  dial: number | null
  lightsOn: boolean | null
  sidetone: SidetoneLevel | null
  serial: string | null
  firmware: string | null
}

export interface DeviceSnapshot {
  connection: ConnectionState
  model: {
    id: number
    name: string
    family: string
    verified: boolean
    zones: string[]
  } | null
  status: HeadsetStatus
  lighting: LightingConfig | null
  error: string | null
}

export type Locale = 'pt-BR' | 'en-US'

export interface AppSettingsView {
  locale: Locale
  lighting: LightingConfig | null
  eq: import('./eq.ts').EqConfig
  spatial: import('./spatial.ts').SpatialConfig
}

export interface WindowBounds {
  x: number
  y: number
  width: number
  height: number
}
