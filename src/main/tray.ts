import {
  Menu,
  type MenuItemConstructorOptions,
  nativeImage,
  Tray,
} from 'electron'
import { configFromPreset, LIGHTING_PRESETS } from '../shared/presets.ts'
import {
  type DeviceSnapshot,
  type Locale,
  SIDETONE_LEVELS,
  type SidetoneLevel,
} from '../shared/types.ts'
import type { HeadsetService } from './hardware/service.ts'
import type { SettingsStore } from './settings.ts'

interface TrayLabels {
  status: {
    noDongle: string
    noAccess: string
    unverified: string
    headsetOff: string
    headsetReady: (battery: number | null, micMuted: boolean | null) => string
  }
  lights: string
  lighting: string
  sidetone: string
  sidetoneLevels: Record<SidetoneLevel, string>
  presets: Record<string, string>
  openWindow: string
  quit: string
  micMuted: string
  micActive: string
  battery: string
}

const LABELS: Record<Locale, TrayLabels> = {
  'pt-BR': {
    status: {
      noDongle: 'Nenhum dongle conectado',
      noAccess: 'Sem permissão de acesso',
      unverified: 'Modelo não verificado',
      headsetOff: 'Headset desligado',
      headsetReady: (battery, muted) => {
        const parts: string[] = []
        parts.push(
          battery === null ? 'Bateria indisponível' : `Bateria ${battery}%`,
        )
        parts.push(muted ? 'Mic mudo' : 'Mic ativo')
        return parts.join(' · ')
      },
    },
    lights: 'Luzes',
    lighting: 'Iluminação',
    sidetone: 'Sidetone',
    sidetoneLevels: {
      off: 'Desligado',
      low: 'Baixo',
      mid: 'Médio',
      high: 'Alto',
    },
    presets: {
      factory: 'Fábrica',
      dystopia: 'Dystopia',
      sniper: 'Sniper',
      spectrum: 'Spectrum',
      glitch: 'Glitch',
    },
    openWindow: 'Abrir janela',
    quit: 'Sair',
    micMuted: 'Mic mudo',
    micActive: 'Mic ativo',
    battery: 'Bateria',
  },
  'en-US': {
    status: {
      noDongle: 'No dongle connected',
      noAccess: 'No device access',
      unverified: 'Unverified model',
      headsetOff: 'Headset off',
      headsetReady: (battery, muted) => {
        const parts: string[] = []
        parts.push(
          battery === null ? 'Battery unavailable' : `Battery ${battery}%`,
        )
        parts.push(muted ? 'Mic muted' : 'Mic active')
        return parts.join(' · ')
      },
    },
    lights: 'Lights',
    lighting: 'Lighting',
    sidetone: 'Sidetone',
    sidetoneLevels: {
      off: 'Off',
      low: 'Low',
      mid: 'Mid',
      high: 'High',
    },
    presets: {
      factory: 'Factory',
      dystopia: 'Dystopia',
      sniper: 'Sniper',
      spectrum: 'Spectrum',
      glitch: 'Glitch',
    },
    openWindow: 'Open window',
    quit: 'Quit',
    micMuted: 'Mic muted',
    micActive: 'Mic active',
    battery: 'Battery',
  },
}

export interface TrayController {
  refreshLocale(): void
  destroy(): void
}

export interface TrayOptions {
  service: HeadsetService
  settings: SettingsStore
  iconPath: string
  onOpen: () => void
  onQuit: () => void
}

export function createTray(options: TrayOptions): TrayController {
  const { service, settings, iconPath, onOpen, onQuit } = options
  const tray = new Tray(nativeImage.createFromPath(iconPath))
  let snapshot: DeviceSnapshot = service.getSnapshot()

  function labels(): TrayLabels {
    return LABELS[settings.get().locale]
  }

  function statusLine(state: DeviceSnapshot, text: TrayLabels): string {
    switch (state.connection) {
      case 'ready':
        return text.status.headsetReady(
          state.status.battery,
          state.status.micMuted,
        )
      case 'headset-off':
        return text.status.headsetOff
      case 'unverified':
        return text.status.unverified
      case 'no-access':
        return text.status.noAccess
      default:
        return text.status.noDongle
    }
  }

  function rebuild(): void {
    const text = labels()
    const ready = snapshot.connection === 'ready'
    const presets: MenuItemConstructorOptions[] = LIGHTING_PRESETS.map(
      preset => ({
        label: text.presets[preset.id] ?? preset.id,
        type: 'radio',
        checked: snapshot.lighting?.presetId === preset.id,
        enabled: ready,
        click: () => {
          void service
            .applyLighting(configFromPreset(preset))
            .catch(() => undefined)
        },
      }),
    )
    const template: MenuItemConstructorOptions[] = [
      {
        label: statusLine(snapshot, text),
        enabled: false,
      },
      { type: 'separator' },
      {
        label: text.lights,
        type: 'checkbox',
        checked: snapshot.status.lightsOn === true,
        enabled: ready,
        click: () => {
          void service
            .setLights(!(snapshot.status.lightsOn === true))
            .catch(() => undefined)
        },
      },
      {
        label: text.lighting,
        submenu: presets,
        enabled: ready,
      },
      {
        label: text.sidetone,
        submenu: SIDETONE_LEVELS.map(level => ({
          label: text.sidetoneLevels[level],
          type: 'radio' as const,
          checked: snapshot.status.sidetone === level,
          enabled: ready,
          click: () => {
            void service.setSidetone(level).catch(() => undefined)
          },
        })),
        enabled: ready,
      },
      { type: 'separator' },
      {
        label: text.openWindow,
        click: onOpen,
      },
      {
        label: text.quit,
        click: onQuit,
      },
    ]
    tray.setContextMenu(Menu.buildFromTemplate(template))
    tray.setToolTip(`Quantum Control — ${statusLine(snapshot, text)}`)
  }

  tray.on('click', onOpen)

  const unsubscribe = service.subscribe(next => {
    snapshot = next
    rebuild()
  })

  rebuild()

  return {
    refreshLocale: rebuild,
    destroy: () => {
      unsubscribe()
      tray.destroy()
    },
  }
}
