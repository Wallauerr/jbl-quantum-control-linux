export const SPATIAL_ROOM_TYPES = [0, 1, 2] as const
export type SpatialRoomType = (typeof SPATIAL_ROOM_TYPES)[number]

export const SPATIAL_HEAD_MIN_CM = 15
export const SPATIAL_HEAD_MAX_CM = 25

export const SPATIAL_DATA_FILES = [
  'HX3DSystem.bin',
  'HX3DSystem_small.bin',
  'HX3DSystem_big.bin',
] as const

/**
 * Room type values follow QuantumENGINE's profile (0 = Small, 1 = Medium,
 * 2 = Large). HX3D orders its datasets differently, so the mapping below is
 * applied explicitly.
 */
export const SPATIAL_ROOM_FILES: Record<SpatialRoomType, string> = {
  0: 'HX3DSystem_small.bin',
  1: 'HX3DSystem.bin',
  2: 'HX3DSystem_big.bin',
}

export interface SpatialConfig {
  enabled: boolean
  roomType: SpatialRoomType
  headSizeCm: number
  dataDir: string
}

export type SpatialStatus = 'off' | 'starting' | 'running' | 'error'

export interface SpatialSnapshot {
  config: SpatialConfig
  status: SpatialStatus
  error: string | null
  dataFound: boolean
  dataDir: string | null
}

export const DEFAULT_SPATIAL_CONFIG: SpatialConfig = {
  enabled: false,
  roomType: 1,
  headSizeCm: 20,
  dataDir: '',
}

export function normalizeSpatialConfig(config: SpatialConfig): SpatialConfig {
  const roomType = SPATIAL_ROOM_TYPES.includes(config.roomType)
    ? config.roomType
    : DEFAULT_SPATIAL_CONFIG.roomType
  const headSizeCm = Number.isFinite(config.headSizeCm)
    ? Math.min(
        SPATIAL_HEAD_MAX_CM,
        Math.max(SPATIAL_HEAD_MIN_CM, Math.round(config.headSizeCm)),
      )
    : DEFAULT_SPATIAL_CONFIG.headSizeCm
  return {
    enabled: Boolean(config.enabled),
    roomType,
    headSizeCm,
    dataDir: typeof config.dataDir === 'string' ? config.dataDir : '',
  }
}
