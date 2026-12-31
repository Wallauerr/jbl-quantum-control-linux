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
  'sound.spatial.title': 'Quantum Spatial',
  'sound.spatial.hint':
    'Som espacial 7.1 no estilo do QuantumENGINE, processado no PC via PipeWire. Enquanto ativo, vira a saída padrão.',
  'sound.spatial.starting': 'Iniciando Quantum Spatial…',
  'sound.spatial.running': 'Ativo (saída 7.1)',
  'sound.spatial.room.title': 'Tamanho da sala',
  'sound.spatial.room.small': 'Pequeno',
  'sound.spatial.room.medium': 'Médio',
  'sound.spatial.room.large': 'Grande',
  'sound.spatial.room.hint':
    'Controla a ambiência e a sensação de distância (Pequeno/Médio/Grande).',
  'sound.spatial.head.title': 'Diâmetro da cabeça',
  'sound.spatial.head.value': '{value} cm',
  'sound.spatial.head.min': '15 cm',
  'sound.spatial.head.max': '25 cm',
  'sound.spatial.head.hint':
    'Distância entre os ouvidos usada no atraso interaural.',
  'sound.spatial.data.title': 'Dados do Quantum Spatial',
  'sound.spatial.data.missing':
    'Copie HX3DSystem.bin, HX3DSystem_small.bin e HX3DSystem_big.bin de C:\\Windows\\System32\\JBLQuantumENGINE\\apo (no Windows) para uma pasta e selecione-a aqui. O app não distribui esses arquivos.',
  'sound.spatial.data.none':
    'Nenhuma pasta selecionada (padrão: ~/.local/share/quantum-control/hx3d)',
  'sound.spatial.data.choose': 'Selecionar pasta…',
  'errors.spatial.data-missing':
    'Os arquivos de dados do Quantum Spatial não foram encontrados na pasta selecionada.',
  'errors.spatial.data-invalid':
    'Os arquivos de dados do Quantum Spatial não puderam ser lidos.',
  'errors.spatial.target-missing':
    'Não encontrei a saída do headset no PipeWire.',
  'errors.spatial.pipewire-unavailable':
    'Não foi possível consultar o PipeWire (pw-dump).',
  'errors.spatial.pipewire-missing': 'O comando pipewire não foi encontrado.',
  'errors.spatial.start-timeout':
    'O filtro do Quantum Spatial não iniciou a tempo.',
  'errors.spatial.start-failed': 'Falha ao iniciar o Quantum Spatial.',
  'errors.spatial.filter-failed': 'O filtro do Quantum Spatial parou.',
  'errors.spatial.set-default-failed':
    'Não foi possível mudar a saída padrão para o Quantum Spatial.',
  'errors.spatial.unknown': 'Falha no Quantum Spatial.',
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
  'tabs.eq': 'EQ',
  'eq.enable.title': 'Equalizador',
  'eq.enable.hint': 'EQ aplicado no PC via PipeWire, na saída do headset.',
  'eq.status.starting': 'Iniciando filtro…',
  'eq.status.running': 'Ativo via PipeWire',
  'eq.profile.title': 'Perfil',
  'eq.profile.hint': 'Curva de resposta do equalizador',
  'eq.profile.select': 'Perfil de EQ',
  'eq.profile.general': 'Geral',
  'eq.profile.games': 'Jogos',
  'eq.profile.custom': 'Personalizado (10 bandas)',
  'eq.curve.label': 'Curva de resposta do equalizador',
  'eq.correction.title': 'Ajuste do headset',
  'eq.correction.hint':
    'Curva de fábrica do Quantum 610 aplicada por baixo do perfil.',
  'eq.correction.off': 'Desligado',
  'eq.correction.jbl610': 'JBL 610',
  'eq.bands.title': '10 bandas',
  'eq.bands.hint': 'Ajuste os ganhos em dB para o perfil personalizado.',
  'eq.bands.slider': 'Ganho em {freq}',
  'eq.note':
    'O EQ é processado no PC e só afeta o áudio do headset. Desative para voltar ao som direto.',
  'eq.errors.target-missing':
    'Não encontrei a saída do headset no PipeWire. Verifique se o dongle está conectado.',
  'eq.errors.pipewire-unavailable':
    'Não foi possível consultar o PipeWire (pw-dump).',
  'eq.errors.pipewire-missing': 'O comando pipewire não foi encontrado.',
  'eq.errors.start-timeout': 'O filtro de EQ não iniciou a tempo.',
  'eq.errors.start-failed': 'Falha ao iniciar o filtro de EQ.',
  'eq.errors.filter-failed': 'O filtro de EQ parou.',
  'eq.errors.unknown': 'Falha no equalizador.',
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
  'sound.spatial.title': 'Quantum Spatial',
  'sound.spatial.hint':
    'QuantumENGINE-style 7.1 spatial sound processed on the PC through PipeWire. While active, it becomes the default output.',
  'sound.spatial.starting': 'Starting Quantum Spatial…',
  'sound.spatial.running': 'Active (7.1 output)',
  'sound.spatial.room.title': 'Room size',
  'sound.spatial.room.small': 'Small',
  'sound.spatial.room.medium': 'Medium',
  'sound.spatial.room.large': 'Large',
  'sound.spatial.room.hint':
    'Controls ambience and the sense of distance (Small/Medium/Large).',
  'sound.spatial.head.title': 'Head diameter',
  'sound.spatial.head.value': '{value} cm',
  'sound.spatial.head.min': '15 cm',
  'sound.spatial.head.max': '25 cm',
  'sound.spatial.head.hint':
    'Distance between the ears used by the interaural delay model.',
  'sound.spatial.data.title': 'Quantum Spatial data',
  'sound.spatial.data.missing':
    'Copy HX3DSystem.bin, HX3DSystem_small.bin and HX3DSystem_big.bin from C:\\Windows\\System32\\JBLQuantumENGINE\\apo (on Windows) into a folder and select it here. The app does not distribute these files.',
  'sound.spatial.data.none':
    'No folder selected (default: ~/.local/share/quantum-control/hx3d)',
  'sound.spatial.data.choose': 'Choose folder…',
  'errors.spatial.data-missing':
    'Quantum Spatial data files were not found in the selected folder.',
  'errors.spatial.data-invalid':
    'The Quantum Spatial data files could not be read.',
  'errors.spatial.target-missing':
    'Could not find the headset output in PipeWire.',
  'errors.spatial.pipewire-unavailable': 'Could not query PipeWire (pw-dump).',
  'errors.spatial.pipewire-missing': 'The pipewire command was not found.',
  'errors.spatial.start-timeout':
    'The Quantum Spatial filter did not start in time.',
  'errors.spatial.start-failed': 'Failed to start Quantum Spatial.',
  'errors.spatial.filter-failed': 'The Quantum Spatial filter stopped.',
  'errors.spatial.set-default-failed':
    'Could not switch the default output to Quantum Spatial.',
  'errors.spatial.unknown': 'Quantum Spatial failed.',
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
  'tabs.eq': 'EQ',
  'eq.enable.title': 'Equalizer',
  'eq.enable.hint':
    'EQ applied on the PC through PipeWire on the headset output.',
  'eq.status.starting': 'Starting filter…',
  'eq.status.running': 'Active via PipeWire',
  'eq.profile.title': 'Profile',
  'eq.profile.hint': 'Equalizer response curve',
  'eq.profile.select': 'EQ profile',
  'eq.profile.general': 'General',
  'eq.profile.games': 'Games',
  'eq.profile.custom': 'Custom (10 bands)',
  'eq.curve.label': 'Equalizer response curve',
  'eq.correction.title': 'Headset tuning',
  'eq.correction.hint': 'Quantum 610 factory curve applied under the profile.',
  'eq.correction.off': 'Off',
  'eq.correction.jbl610': 'JBL 610',
  'eq.bands.title': '10 bands',
  'eq.bands.hint': 'Adjust gains in dB for the custom profile.',
  'eq.bands.slider': 'Gain at {freq}',
  'eq.note':
    'EQ is processed on the PC and only affects headset audio. Turn it off to return to direct sound.',
  'eq.errors.target-missing':
    'Could not find the headset output in PipeWire. Check that the dongle is connected.',
  'eq.errors.pipewire-unavailable': 'Could not query PipeWire (pw-dump).',
  'eq.errors.pipewire-missing': 'The pipewire command was not found.',
  'eq.errors.start-timeout': 'The EQ filter did not start in time.',
  'eq.errors.start-failed': 'Failed to start the EQ filter.',
  'eq.errors.filter-failed': 'The EQ filter stopped.',
  'eq.errors.unknown': 'Equalizer failed.',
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
