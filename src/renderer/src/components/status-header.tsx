import { type MessageKey, useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { DeviceSnapshot } from '../../../shared/types'

export interface StatusHeaderProps {
  snapshot: DeviceSnapshot
}

const LOW_BATTERY = 15

export function StatusHeader({ snapshot }: StatusHeaderProps) {
  const { t } = useI18n()
  const status = statusCopy(snapshot, t)
  const battery =
    snapshot.connection === 'ready' ? snapshot.status.battery : null
  const low = battery !== null && battery <= LOW_BATTERY

  return (
    <header
      data-slot="status-header"
      className="grid grid-cols-[auto_1fr] items-end gap-4 rounded-xl border border-border bg-gradient-to-br from-secondary to-card px-4 pt-3.5 pb-3">
      <div>
        <div
          aria-hidden="true"
          className={cn(
            'flex items-start gap-0.5',
            battery === null && 'text-line-strong',
            low && 'text-destructive',
          )}>
          <span className="num text-[60px] leading-[0.86] font-[250] tracking-[-0.035em] [font-variation-settings:'wdth'_112]">
            {battery ?? '--'}
          </span>
          {battery !== null ? (
            <span className="mt-1.5 text-lg font-normal text-ink-2 [font-variation-settings:'wdth'_112]">
              %
            </span>
          ) : null}
        </div>
        <span
          className={cn(
            'mt-2.5 block text-xs text-muted-foreground',
            low && 'text-destructive',
          )}>
          {low ? t('status.batteryLow') : t('status.battery')}
        </span>
      </div>

      <div
        role="status"
        className="flex min-w-0 flex-col items-end gap-1 pb-px text-right">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
          <span
            aria-hidden="true"
            className={cn(
              'size-[7px] rounded-full border border-muted-foreground',
              status.live &&
                'border-foreground bg-foreground shadow-[0_0_0_3px_rgb(236_232_225_/_0.12)]',
            )}
          />
          {status.title}
        </span>
        <span className="max-w-[26ch] text-xs text-pretty text-muted-foreground">
          {status.detail}
        </span>
      </div>
    </header>
  )
}

function statusCopy(
  snapshot: DeviceSnapshot,
  t: (key: MessageKey) => string,
): { title: string; detail: string; live: boolean } {
  switch (snapshot.connection) {
    case 'ready':
      return {
        title: t('status.connected'),
        detail: t('status.connectedDetail'),
        live: true,
      }
    case 'headset-off':
      return {
        title: t('status.headsetOff'),
        detail: t('status.headsetOffDetail'),
        live: false,
      }
    case 'unverified':
      return {
        title: t('status.unverified'),
        detail: t('status.unverifiedDetail'),
        live: false,
      }
    case 'no-access':
      return {
        title: t('status.noAccess'),
        detail: t('status.noAccessDetail'),
        live: false,
      }
    default:
      return {
        title: t('status.noDongle'),
        detail: t('status.noDongleDetail'),
        live: false,
      }
  }
}
