import { dialog, ipcMain } from 'electron'
import { z } from 'zod'
import { type Locale, SIDETONE_LEVELS } from '../shared/types.ts'
import type { EqualizerService } from './audio/equalizer.ts'
import type { SpatialService } from './audio/spatial.ts'
import type { HeadsetService } from './hardware/service.ts'
import {
  eqConfigSchema,
  lightingConfigSchema,
  type SettingsStore,
} from './settings.ts'

const localeSchema = z.enum(['pt-BR', 'en-US'])
const sidetoneSchema = z.enum(SIDETONE_LEVELS)
const spatialPatchSchema = z
  .object({
    enabled: z.boolean().optional(),
    roomType: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    headSizeCm: z.number().int().min(15).max(25).optional(),
    dataDir: z.string().max(4096).optional(),
  })
  .strict()

export interface IpcOptions {
  service: HeadsetService
  equalizer: EqualizerService
  spatial: SpatialService
  settings: SettingsStore
  onLocaleChanged: (locale: Locale) => void
}

export function registerIpc(options: IpcOptions): void {
  const { service, equalizer, spatial, settings, onLocaleChanged } = options

  ipcMain.handle('device:get-state', () => service.getSnapshot())
  ipcMain.handle('device:refresh', () => service.refresh())

  ipcMain.handle('lights:set', (_event, on: unknown) => {
    return service.setLights(z.boolean().parse(on))
  })

  ipcMain.handle('lighting:apply', (_event, config: unknown) => {
    return service.applyLighting(lightingConfigSchema.parse(config))
  })

  ipcMain.handle('sidetone:set', (_event, level: unknown) => {
    return service.setSidetone(sidetoneSchema.parse(level))
  })

  ipcMain.handle('settings:get', () => settings.get())

  ipcMain.handle('eq:get-state', () => equalizer.getSnapshot())

  ipcMain.handle('eq:set', (_event, config: unknown) => {
    return equalizer.setConfig(eqConfigSchema.parse(config))
  })

  ipcMain.handle('spatial:get-state', () => spatial.getSnapshot())

  ipcMain.handle('spatial:update-config', (_event, patch: unknown) => {
    return spatial.updateConfig(spatialPatchSchema.parse(patch))
  })

  ipcMain.handle('spatial:choose-data-dir', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
    })
    if (result.canceled) return null
    return result.filePaths[0] ?? null
  })

  ipcMain.handle('locale:set', (_event, locale: unknown) => {
    const parsed = localeSchema.parse(locale)
    settings.setLocale(parsed)
    onLocaleChanged(parsed)
    return settings.get()
  })
}
