import { type MessageKey, useI18n } from '@/lib/i18n'
import {
  CUSTOM_PROFILE_ID,
  EQ_MAX_GAIN,
  EQ_MIN_GAIN,
  EQ_PROFILE_FREQS,
  EQ_PROFILES,
  type EqConfig,
  type EqSnapshot,
} from '../../../shared/eq.ts'
import type { DeviceSnapshot } from '../../../shared/types.ts'
import { EqCurve } from './eq-curve'
import { PanelCard } from './panel-card'
import { SegmentedControl } from './segmented-control'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from './ui/select'
import { Slider } from './ui/slider'
import { Switch } from './ui/switch'

export interface EqPanelProps {
  device: DeviceSnapshot
  eq: EqSnapshot
  draft: EqConfig
  onDraftChange: (config: EqConfig) => void
  onApply: (config: EqConfig) => void
}

const GENERAL_PROFILES = new Set([
  'flat',
  'bassboost',
  'cinematic',
  'fps',
  'moba',
  'rpg',
])

const EQ_ERROR_KEYS: Record<string, MessageKey> = {
  'target-missing': 'eq.errors.target-missing',
  'pipewire-unavailable': 'eq.errors.pipewire-unavailable',
  'pipewire-missing': 'eq.errors.pipewire-missing',
  'start-timeout': 'eq.errors.start-timeout',
  'start-failed': 'eq.errors.start-failed',
  'filter-failed': 'eq.errors.filter-failed',
}

export function EqPanel({
  device,
  eq,
  draft,
  onDraftChange,
  onApply,
}: EqPanelProps) {
  const { t } = useI18n()
  const available =
    Boolean(device.model?.verified) && device.connection !== 'no-access'
  const errorMessage =
    eq.status === 'error'
      ? t(EQ_ERROR_KEYS[eq.error ?? ''] ?? 'eq.errors.unknown')
      : null
  const generalProfiles = EQ_PROFILES.filter(profile =>
    GENERAL_PROFILES.has(profile.id),
  )
  const gameProfiles = EQ_PROFILES.filter(
    profile => !GENERAL_PROFILES.has(profile.id),
  )

  function commit(patch: Partial<EqConfig>): void {
    const next = { ...draft, ...patch }
    onDraftChange(next)
    onApply(next)
  }

  function setGain(index: number, value: number, apply: boolean): void {
    const customGains = [...draft.customGains]
    customGains[index] = value
    const next = { ...draft, customGains }
    onDraftChange(next)
    if (apply) onApply(next)
  }

  const correctionOptions = [
    { value: 'off' as const, label: t('eq.correction.off') },
    { value: 'jbl610' as const, label: t('eq.correction.jbl610') },
  ]

  return (
    <div className="flex flex-col gap-3">
      {!available ? (
        <p className="text-xs text-muted-foreground">
          {t('common.requiresHeadset')}
        </p>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {errorMessage}
        </p>
      ) : null}

      <PanelCard
        title={t('eq.enable.title')}
        hint={t('eq.enable.hint')}
        aside={
          <Switch
            aria-label={t('eq.enable.title')}
            checked={draft.enabled}
            disabled={!available}
            onCheckedChange={enabled => commit({ enabled })}
          />
        }>
        {draft.enabled &&
        (eq.status === 'starting' || eq.status === 'running') ? (
          <p className="text-xs text-muted-foreground">
            {eq.status === 'starting'
              ? t('eq.status.starting')
              : t('eq.status.running')}
          </p>
        ) : null}
      </PanelCard>

      <PanelCard title={t('eq.profile.title')} hint={t('eq.profile.hint')}>
        <Select
          value={draft.profileId}
          disabled={!available}
          onValueChange={profileId => commit({ profileId })}>
          <SelectTrigger aria-label={t('eq.profile.select')}>
            <SelectValue placeholder={t('eq.profile.title')} />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>{t('eq.profile.general')}</SelectLabel>
              {generalProfiles.map(profile => (
                <SelectItem key={profile.id} value={profile.id}>
                  {profile.name}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>{t('eq.profile.games')}</SelectLabel>
              {gameProfiles.map(profile => (
                <SelectItem key={profile.id} value={profile.id}>
                  {profile.name}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectGroup>
              <SelectItem value={CUSTOM_PROFILE_ID}>
                {t('eq.profile.custom')}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>

        <div className="mt-3">
          <EqCurve config={draft} />
        </div>
      </PanelCard>

      <PanelCard
        title={t('eq.correction.title')}
        hint={t('eq.correction.hint')}>
        <SegmentedControl
          ariaLabel={t('eq.correction.title')}
          value={draft.correction}
          options={correctionOptions}
          disabled={!available}
          onChange={correction => commit({ correction })}
        />
      </PanelCard>

      {draft.profileId === CUSTOM_PROFILE_ID ? (
        <PanelCard title={t('eq.bands.title')} hint={t('eq.bands.hint')}>
          <div className="flex flex-col gap-2.5">
            {EQ_PROFILE_FREQS.map((freq, index) => {
              const gain = draft.customGains[index] ?? 0
              const label = formatFrequencyLabel(freq)
              return (
                <div
                  key={freq}
                  className="grid grid-cols-[52px_1fr_66px] items-center gap-3">
                  <span className="text-xs text-muted-foreground">{label}</span>
                  <Slider
                    aria-label={t('eq.bands.slider', { freq: label })}
                    min={EQ_MIN_GAIN}
                    max={EQ_MAX_GAIN}
                    step={0.5}
                    value={[gain]}
                    disabled={!available}
                    onValueChange={values =>
                      setGain(index, values[0] ?? 0, false)
                    }
                    onValueCommit={values =>
                      setGain(index, values[0] ?? 0, true)
                    }
                  />
                  <span className="num text-right text-xs text-muted-foreground">
                    {formatGain(gain)}
                  </span>
                </div>
              )
            })}
          </div>
        </PanelCard>
      ) : null}

      <p className="px-1 text-xs text-pretty text-muted-foreground">
        {t('eq.note')}
      </p>
    </div>
  )
}

function formatFrequencyLabel(freq: number): string {
  return freq >= 1000 ? `${freq / 1000} kHz` : `${freq} Hz`
}

function formatGain(value: number): string {
  const rounded = Math.round(value * 10) / 10
  const sign = rounded > 0 ? '+' : ''
  return `${sign}${rounded.toFixed(1)} dB`
}
