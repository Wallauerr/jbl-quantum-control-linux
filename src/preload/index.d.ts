import type { EqConfig, EqSnapshot } from '../shared/eq.ts'
import type { SpatialConfig, SpatialSnapshot } from '../shared/spatial.ts'
import type {
  AppSettingsView,
  DeviceSnapshot,
  LightingConfig,
  Locale,
  SidetoneLevel,
  WindowBounds,
} from '../shared/types.ts'

interface Api {
  getState: () => Promise<DeviceSnapshot>
  refresh: () => Promise<DeviceSnapshot>
  setLights: (on: boolean) => Promise<DeviceSnapshot>
  applyLighting: (config: LightingConfig) => Promise<DeviceSnapshot>
  setSidetone: (level: SidetoneLevel) => Promise<DeviceSnapshot>
  getEqState: () => Promise<EqSnapshot>
  setEq: (config: EqConfig) => Promise<EqSnapshot>
  onEqState: (callback: (state: EqSnapshot) => void) => () => void
  getSpatialState: () => Promise<SpatialSnapshot>
  updateSpatialConfig: (
    patch: Partial<SpatialConfig>,
  ) => Promise<SpatialSnapshot>
  chooseSpatialDataDir: () => Promise<string | null>
  onSpatialState: (callback: (state: SpatialSnapshot) => void) => () => void
  getSettings: () => Promise<AppSettingsView>
  setLocale: (locale: Locale) => Promise<AppSettingsView>
  onState: (callback: (state: DeviceSnapshot) => void) => () => void
  minimize: () => Promise<void>
  toggleMaximize: () => Promise<void>
  closeWindow: () => Promise<void>
  getBounds: () => Promise<WindowBounds>
  setBounds: (bounds: WindowBounds) => void
  onMaximized: (callback: (maximized: boolean) => void) => () => void
}

declare global {
  interface Window {
    api: Api
  }
}
