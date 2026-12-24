import { MicIcon, MicOffIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { errorKey } from '@/lib/errors'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import {
  type DeviceSnapshot,
  SIDETONE_LEVELS,
  type SidetoneLevel,
} from '../../../shared/types'
import { PanelCard } from './panel-card'
import { SegmentedControl } from './segmented-control'

export interface SoundPanelProps {
  snapshot: DeviceSnapshot
}

export function SoundPanel({ snapshot }: SoundPanelProps) {
  const { t } = useI18n()
  const [pending, setPending] = useState(false)
  const ready = snapshot.connection === 'ready'
  const micMuted = ready ? snapshot.status.micMuted : null
  const dial = ready ? snapshot.status.dial : null
  const dialPercent = dial === null ? 0 : Math.min(100, (dial / 16) * 100)

  const sidetoneOptions = SIDETONE_LEVELS.map(level => ({
    value: level,
    label: t(`sound.sidetone.${level}`),
  }))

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
