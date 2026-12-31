import { FolderOpenIcon, MicIcon, MicOffIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { errorKey } from '@/lib/errors'
import { type MessageKey, useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import {
  SPATIAL_HEAD_MAX_CM,
  SPATIAL_HEAD_MIN_CM,
  type SpatialConfig,
  type SpatialRoomType,
  type SpatialSnapshot,
} from '../../../shared/spatial'
import {
  type DeviceSnapshot,
  SIDETONE_LEVELS,
  type SidetoneLevel,
} from '../../../shared/types'
import { PanelCard } from './panel-card'
import { SegmentedControl } from './segmented-control'
import { Button } from './ui/button'
import { Slider } from './ui/slider'
import { Switch } from './ui/switch'

export interface SoundPanelProps {
  snapshot: DeviceSnapshot
  spatial: SpatialSnapshot
  onSpatialChange: (patch: Partial<SpatialConfig>) => void
  onChooseSpatialDataDir: () => void
}

const SPATIAL_ERROR_KEYS: Record<string, MessageKey> = {
  'data-missing': 'errors.spatial.data-missing',
  'data-invalid': 'errors.spatial.data-invalid',
  'target-missing': 'errors.spatial.target-missing',
  'pipewire-unavailable': 'errors.spatial.pipewire-unavailable',
  'pipewire-missing': 'errors.spatial.pipewire-missing',
  'start-timeout': 'errors.spatial.start-timeout',
  'start-failed': 'errors.spatial.start-failed',
  'filter-failed': 'errors.spatial.filter-failed',
  'set-default-failed': 'errors.spatial.set-default-failed',
}

export function SoundPanel({
  snapshot,
  spatial,
  onSpatialChange,
  onChooseSpatialDataDir,
}: SoundPanelProps) {
  const { t } = useI18n()
  const [pending, setPending] = useState(false)
  const [headDraft, setHeadDraft] = useState(spatial.config.headSizeCm)
  const ready = snapshot.connection === 'ready'
  const micMuted = ready ? snapshot.status.micMuted : null
  const dial = ready ? snapshot.status.dial : null
  const dialPercent = dial === null ? 0 : Math.min(100, (dial / 16) * 100)
  const spatialAvailable =
    Boolean(snapshot.model?.verified) && snapshot.connection !== 'no-access'
  const spatialError =
    spatial.status === 'error'
      ? t(SPATIAL_ERROR_KEYS[spatial.error ?? ''] ?? 'errors.spatial.unknown')
      : null

  useEffect(() => {
    setHeadDraft(spatial.config.headSizeCm)
  }, [spatial.config.headSizeCm])

  const sidetoneOptions = SIDETONE_LEVELS.map(level => ({
    value: level,
    label: t(`sound.sidetone.${level}`),
  }))
  const roomOptions: { value: string; label: string }[] = [
    { value: '0', label: t('sound.spatial.room.small') },
    { value: '1', label: t('sound.spatial.room.medium') },
    { value: '2', label: t('sound.spatial.room.large') },
  ]

  async function handleSidetone(level: SidetoneLevel): Promise<void> {
    if (pending || !window.api) return
    setPending(true)
    try {
      await window.api.setSidetone(level)
    } catch (error) {
      toast.error(t(errorKey(error)))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {!ready ? (
        <p className="text-xs text-muted-foreground">
          {t('common.requiresHeadset')}
        </p>
      ) : null}

      <PanelCard
        title={t('sound.spatial.title')}
        hint={t('sound.spatial.hint')}
        aside={
          <Switch
            aria-label={t('sound.spatial.title')}
            checked={spatial.config.enabled}
            disabled={!spatialAvailable}
            onCheckedChange={checked => onSpatialChange({ enabled: checked })}
          />
        }>
        <div className="flex flex-col gap-3">
          {spatialError ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {spatialError}
            </p>
          ) : null}
          {spatial.config.enabled &&
          (spatial.status === 'starting' || spatial.status === 'running') ? (
            <p className="text-xs text-muted-foreground">
              {spatial.status === 'starting'
                ? t('sound.spatial.starting')
                : t('sound.spatial.running')}
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {t('sound.spatial.room.title')}
            </span>
            <SegmentedControl
              ariaLabel={t('sound.spatial.room.title')}
              value={String(spatial.config.roomType)}
              options={roomOptions}
              onChange={value =>
                onSpatialChange({
                  roomType: Number(value) as SpatialRoomType,
                })
              }
            />
            <p className="text-xs text-muted-foreground">
              {t('sound.spatial.room.hint')}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs font-medium text-muted-foreground">
                {t('sound.spatial.head.title')}
              </span>
              <span className="num text-xs text-muted-foreground">
                {t('sound.spatial.head.value', { value: headDraft })}
              </span>
            </div>
            <Slider
              aria-label={t('sound.spatial.head.title')}
              min={SPATIAL_HEAD_MIN_CM}
              max={SPATIAL_HEAD_MAX_CM}
              step={1}
              value={[headDraft]}
              onValueChange={values => {
                setHeadDraft(values[0] ?? spatial.config.headSizeCm)
              }}
              onValueCommit={values => {
                const value = values[0] ?? spatial.config.headSizeCm
                setHeadDraft(value)
                onSpatialChange({ headSizeCm: value })
              }}
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>{t('sound.spatial.head.min')}</span>
              <span>{t('sound.spatial.head.max')}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('sound.spatial.head.hint')}
            </p>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <span className="text-xs font-medium text-muted-foreground">
              {t('sound.spatial.data.title')}
            </span>
            {!spatial.dataFound ? (
              <p className="rounded-lg border border-border bg-background/40 px-3 py-2 text-xs text-pretty text-muted-foreground">
                {t('sound.spatial.data.missing')}
              </p>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <span
                className="min-w-0 truncate text-xs text-muted-foreground"
                title={spatial.dataDir ?? undefined}>
                {spatial.dataDir ?? t('sound.spatial.data.none')}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onChooseSpatialDataDir}>
                <FolderOpenIcon className="size-3.5" />
                {t('sound.spatial.data.choose')}
              </Button>
            </div>
          </div>
        </div>
      </PanelCard>

      <PanelCard
        title={t('sound.sidetone.title')}
        hint={t('sound.sidetone.hint')}>
        <SegmentedControl
          ariaLabel={t('sound.sidetone.title')}
          value={ready ? (snapshot.status.sidetone ?? null) : null}
          options={sidetoneOptions}
          disabled={!ready || pending}
          onChange={level => void handleSidetone(level)}
        />
      </PanelCard>

      <PanelCard title={t('sound.mic.title')} hint={t('sound.mic.hint')}>
        <div className="flex items-center justify-between gap-3">
          <div
            className={cn(
              'grid size-10 place-items-center rounded-lg border border-border bg-background/40',
              micMuted === true ? 'text-muted-foreground' : 'text-foreground',
            )}>
            {micMuted === true ? (
              <MicOffIcon className="size-4" />
            ) : (
              <MicIcon className="size-4" />
            )}
          </div>
          <span
            className={cn(
              'text-sm font-semibold',
              micMuted === null && 'text-muted-foreground',
            )}>
            {micMuted === null
              ? t('device.empty')
              : micMuted
                ? t('sound.mic.muted')
                : t('sound.mic.active')}
          </span>
        </div>
      </PanelCard>

      <PanelCard title={t('sound.dial.title')} hint={t('sound.dial.hint')}>
        <div className="flex items-center gap-3 pt-1">
          <span className="text-xs text-muted-foreground">
            {t('sound.dial.game')}
          </span>
          <div
            className={cn(
              'relative h-1.5 flex-1 rounded-full bg-line-strong/60',
              dial === null && 'opacity-45',
            )}>
            {dial !== null ? (
              <>
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-foreground"
                  style={{ width: `${dialPercent}%` }}
                />
                <div
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground shadow-[0_1px_4px_rgb(0_0_0_/_0.5)]"
                  style={{ left: `${dialPercent}%` }}
                />
              </>
            ) : null}
          </div>
          <span className="text-xs text-muted-foreground">
            {t('sound.dial.chat')}
          </span>
        </div>
      </PanelCard>
    </div>
  )
}
