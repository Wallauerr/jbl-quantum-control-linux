import { createContext, type ReactNode, useContext, useMemo } from 'react'
import type { Locale } from '../../../shared/types.ts'

const ptBR = {
  'app.name': 'Quantum Control',
  'window.minimize': 'Minimizar',
  'window.maximize': 'Maximizar',
  'window.restore': 'Restaurar',
  'window.close': 'Fechar janela',
  'locale.label': 'Idioma',
  'status.battery': 'Bateria',
  'status.batteryLow': 'Bateria fraca',
  'status.connected': 'Conectado',
  'status.connectedDetail': 'Pareado via dongle USB',
  'status.headsetOff': 'Headset desligado',
  'status.headsetOffDetail':
    'O dongle está conectado. Ligue o headset ou aproxime-o.',
  'status.unverified': 'Modelo não verificado',
  'status.unverifiedDetail':
    'Este modelo ainda não foi verificado neste app. O suporte chega em breve.',
  'status.noAccess': 'Sem acesso',
  'status.noAccessDetail':
    'O dongle está conectado, mas não pôde ser aberto. Verifique a regra udev e reconecte o dongle.',
  'status.noDongle': 'Nenhum dongle',
  'status.noDongleDetail': 'Conecte o dongle USB do headset.',
  'tabs.sound': 'Som',
  'tabs.lights': 'Luzes',
  'tabs.device': 'Dispositivo',
  'common.requiresHeadset': 'Ligue o headset para usar este controle.',
  'common.unavailable': 'Indisponível',
  'common.loading': 'Carregando…',
  'sound.sidetone.title': 'Sidetone',
  'sound.sidetone.hint': 'Monitoramento da própria voz',
  'sound.sidetone.off': 'Desligado',
  'sound.sidetone.low': 'Baixo',
  'sound.sidetone.mid': 'Médio',
  'sound.sidetone.high': 'Alto',
  'sound.mic.title': 'Microfone',
  'sound.mic.active': 'Ativo',
  'sound.mic.muted': 'Mudo',
  'sound.mic.hint': 'O mute é controlado pelo botão físico do headset.',
  'sound.dial.title': 'Equilíbrio jogo/chat',
  'sound.dial.game': 'Jogo',
  'sound.dial.chat': 'Chat',
  'sound.dial.hint': 'Posição do dial físico no earcup.',
  'lights.figure.label': 'Prévia da iluminação',
  'lights.power.title': 'Luzes',
  'lights.power.hint': 'Liga ou desliga o logo iluminado.',
  'lights.presets.title': 'Presets',
  'lights.editor.title': 'Personalizado',
  'lights.editor.effect': 'Efeito',
  'lights.editor.effect.solid': 'Fixo',
  'lights.editor.effect.breathing': 'Respiração',
  'lights.editor.effect.wave': 'Onda',
  'lights.editor.effect.glitch': 'Falha',
  'lights.editor.colours': 'Cores',
  'lights.editor.colour': 'Cor {index}',
  'lights.editor.addColour': 'Adicionar cor',
  'lights.editor.removeColour': 'Remover cor {index}',
  'lights.editor.speed': 'Velocidade',
  'lights.editor.brightness': 'Brilho',
  'lights.editor.apply': 'Aplicar no headset',
  'lights.editor.applying': 'Aplicando…',
  'lights.editor.applied': 'Iluminação aplicada',
  'lights.editor.note':
    'O headset não informa a iluminação atual; o app lembra o último ajuste aplicado por aqui.',
  'device.title': 'Headset',
  'device.model': 'Modelo',
  'device.family': 'Família',
  'device.support': 'Suporte',
  'device.serial': 'Serial',
  'device.firmware': 'Firmware',
  'device.usbId': 'ID USB',
  'device.support.verified': 'Verificado',
  'device.support.unverified': 'Não verificado',
  'device.family.flagship': 'Topo de linha',
  'device.family.mid-range': 'Intermediário',
  'device.family.wired': 'Com fio',
  'device.family.earbuds': 'Earbuds',
  'device.family.microphone': 'Microfone',
  'device.family.unknown': 'Desconhecido',
  'device.about':
    'Projeto não oficial, sem vínculo com a JBL ou Harman. O protocolo foi mapeado a partir do próprio dispositivo.',
  'device.empty': '—',
  'errors.no-dongle': 'Nenhum dongle conectado.',
  'errors.no-access': 'Sem permissão para acessar o dispositivo.',
  'errors.unverified': 'Modelo ainda não verificado.',
  'errors.headset-off': 'Ligue o headset para continuar.',
  'errors.protocol': 'O dispositivo respondeu de forma inesperada.',
  'errors.io': 'Falha de comunicação com o headset.',
  'errors.unknown': 'Algo deu errado.',
  'presets.factory': 'Fábrica',
  'presets.dystopia': 'Dystopia',
  'presets.sniper': 'Sniper',
  'presets.spectrum': 'Spectrum',
  'presets.glitch': 'Glitch',
} as const

type MessageKey = keyof typeof ptBR

const enUS: Record<MessageKey, string> = {
  'app.name': 'Quantum Control',
  'window.minimize': 'Minimize',
  'window.maximize': 'Maximize',
  'window.restore': 'Restore',
  'window.close': 'Close window',
  'locale.label': 'Language',
  'status.battery': 'Battery',
  'status.batteryLow': 'Low battery',
  'status.connected': 'Connected',
  'status.connectedDetail': 'Paired via USB dongle',
  'status.headsetOff': 'Headset off',
  'status.headsetOffDetail':
    'The dongle is plugged in. Switch the headset on or bring it closer.',
  'status.unverified': 'Unverified model',
  'status.unverifiedDetail':
    'This model has not been verified in this app yet. Support is coming soon.',
  'status.noAccess': 'No access',
  'status.noAccessDetail':
    'The dongle is plugged in but could not be opened. Check the udev rule and reconnect the dongle.',
  'status.noDongle': 'No dongle',
  'status.noDongleDetail': 'Plug in the headset USB dongle.',
  'tabs.sound': 'Sound',
  'tabs.lights': 'Lights',
  'tabs.device': 'Device',
  'common.requiresHeadset': 'Switch the headset on to use this control.',
  'common.unavailable': 'Unavailable',
  'common.loading': 'Loading…',
  'sound.sidetone.title': 'Sidetone',
  'sound.sidetone.hint': 'Hear your own voice in the headset',
  'sound.sidetone.off': 'Off',
  'sound.sidetone.low': 'Low',
  'sound.sidetone.mid': 'Mid',
  'sound.sidetone.high': 'High',
  'sound.mic.title': 'Microphone',
  'sound.mic.active': 'Active',
  'sound.mic.muted': 'Muted',
  'sound.mic.hint': 'Mute is controlled by the headset physical button.',
  'sound.dial.title': 'Game/chat balance',
  'sound.dial.game': 'Game',
  'sound.dial.chat': 'Chat',
  'sound.dial.hint': 'Position of the physical earcup dial.',
  'lights.figure.label': 'Lighting preview',
  'lights.power.title': 'Lights',
  'lights.power.hint': 'Turns the lit logo on or off.',
  'lights.presets.title': 'Presets',
  'lights.editor.title': 'Custom',
  'lights.editor.effect': 'Effect',
  'lights.editor.effect.solid': 'Solid',
  'lights.editor.effect.breathing': 'Breathing',
  'lights.editor.effect.wave': 'Wave',
  'lights.editor.effect.glitch': 'Glitch',
  'lights.editor.colours': 'Colours',
  'lights.editor.colour': 'Colour {index}',
  'lights.editor.addColour': 'Add colour',
  'lights.editor.removeColour': 'Remove colour {index}',
  'lights.editor.speed': 'Speed',
  'lights.editor.brightness': 'Brightness',
  'lights.editor.apply': 'Apply to headset',
  'lights.editor.applying': 'Applying…',
  'lights.editor.applied': 'Lighting applied',
  'lights.editor.note':
    'The headset does not report its current lighting; the app remembers the last setting applied here.',
  'device.title': 'Headset',
  'device.model': 'Model',
  'device.family': 'Family',
  'device.support': 'Support',
  'device.serial': 'Serial',
  'device.firmware': 'Firmware',
  'device.usbId': 'USB ID',
  'device.support.verified': 'Verified',
  'device.support.unverified': 'Unverified',
  'device.family.flagship': 'Wireless flagship',
  'device.family.mid-range': 'Mid-range',
  'device.family.wired': 'Wired',
  'device.family.earbuds': 'Earbuds',
  'device.family.microphone': 'Microphone',
  'device.family.unknown': 'Unknown',
  'device.about':
    'Unofficial project, not affiliated with JBL or Harman. The protocol was mapped from the device itself.',
  'device.empty': '—',
  'errors.no-dongle': 'No dongle connected.',
  'errors.no-access': 'No permission to access the device.',
  'errors.unverified': 'Model not verified yet.',
  'errors.headset-off': 'Switch the headset on to continue.',
  'errors.protocol': 'The device answered unexpectedly.',
  'errors.io': 'Failed to communicate with the headset.',
  'errors.unknown': 'Something went wrong.',
  'presets.factory': 'Factory',
  'presets.dystopia': 'Dystopia',
  'presets.sniper': 'Sniper',
  'presets.spectrum': 'Spectrum',
  'presets.glitch': 'Glitch',
}

export const LOCALES: { value: Locale; short: string; label: string }[] = [
  { value: 'pt-BR', short: 'PT', label: 'Português (Brasil)' },
  { value: 'en-US', short: 'EN', label: 'English (US)' },
]

interface I18nValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: MessageKey, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export interface I18nProviderProps {
  locale: Locale
  onLocaleChange: (locale: Locale) => void
  children: ReactNode
}

export function I18nProvider({
  locale,
  onLocaleChange,
  children,
}: I18nProviderProps) {
  const value = useMemo<I18nValue>(() => {
    const dictionary = locale === 'pt-BR' ? ptBR : enUS
    return {
      locale,
      setLocale: onLocaleChange,
      t: (key, params) => {
        let text = dictionary[key]
        if (params) {
          for (const [name, value] of Object.entries(params)) {
            text = text.replaceAll(`{${name}}`, String(value))
          }
        }
        return text
      },
    }
  }, [locale, onLocaleChange])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext)
  if (!context) throw new Error('Missing I18nProvider')
  return context
}

export type { MessageKey }
