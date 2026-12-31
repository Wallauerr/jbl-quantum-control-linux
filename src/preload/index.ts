import { contextBridge, ipcRenderer } from 'electron'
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

const api = {
  getState: () =>
    ipcRenderer.invoke('device:get-state') as Promise<DeviceSnapshot>,
  refresh: () =>
    ipcRenderer.invoke('device:refresh') as Promise<DeviceSnapshot>,
  setLights: (on: boolean) =>
    ipcRenderer.invoke('lights:set', on) as Promise<DeviceSnapshot>,
  applyLighting: (config: LightingConfig) =>
    ipcRenderer.invoke('lighting:apply', config) as Promise<DeviceSnapshot>,
  setSidetone: (level: SidetoneLevel) =>
    ipcRenderer.invoke('sidetone:set', level) as Promise<DeviceSnapshot>,
  getEqState: () => ipcRenderer.invoke('eq:get-state') as Promise<EqSnapshot>,
  setEq: (config: EqConfig) =>
    ipcRenderer.invoke('eq:set', config) as Promise<EqSnapshot>,
  onEqState: (callback: (state: EqSnapshot) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, value: EqSnapshot) =>
      callback(value)
    ipcRenderer.on('eq:state', listener)
    return () => {
      ipcRenderer.off('eq:state', listener)
    }
  },
  getSpatialState: () =>
    ipcRenderer.invoke('spatial:get-state') as Promise<SpatialSnapshot>,
  updateSpatialConfig: (patch: Partial<SpatialConfig>) =>
    ipcRenderer.invoke(
      'spatial:update-config',
      patch,
    ) as Promise<SpatialSnapshot>,
  chooseSpatialDataDir: () =>
    ipcRenderer.invoke('spatial:choose-data-dir') as Promise<string | null>,
  onSpatialState: (callback: (state: SpatialSnapshot) => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      value: SpatialSnapshot,
    ) => callback(value)
    ipcRenderer.on('spatial:state', listener)
    return () => {
      ipcRenderer.off('spatial:state', listener)
    }
  },
  getSettings: () =>
    ipcRenderer.invoke('settings:get') as Promise<AppSettingsView>,
  setLocale: (locale: Locale) =>
    ipcRenderer.invoke('locale:set', locale) as Promise<AppSettingsView>,
  onState: (callback: (state: DeviceSnapshot) => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      value: DeviceSnapshot,
    ) => callback(value)
    ipcRenderer.on('device:state', listener)
    return () => {
      ipcRenderer.off('device:state', listener)
    }
  },
  minimize: () => ipcRenderer.invoke('win:minimize') as Promise<void>,
  toggleMaximize: () =>
    ipcRenderer.invoke('win:toggle-maximize') as Promise<void>,
  closeWindow: () => ipcRenderer.invoke('win:close') as Promise<void>,
  getBounds: () =>
    ipcRenderer.invoke('win:get-bounds') as Promise<WindowBounds>,
  setBounds: (bounds: WindowBounds) =>
    ipcRenderer.send('win:set-bounds', bounds),
  onMaximized: (callback: (maximized: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, value: boolean) =>
      callback(value)
    ipcRenderer.on('win:maximized', listener)
    return () => {
      ipcRenderer.off('win:maximized', listener)
    }
  },
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
