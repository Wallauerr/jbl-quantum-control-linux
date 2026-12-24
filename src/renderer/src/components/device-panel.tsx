import { type MessageKey, useI18n } from '@/lib/i18n'
import type { DeviceSnapshot } from '../../../shared/types'
import { PanelCard } from './panel-card'

export interface DevicePanelProps {
  snapshot: DeviceSnapshot
}

export function DevicePanel({ snapshot }: DevicePanelProps) {
  const { t } = useI18n()
  const { model, status } = snapshot
  const empty = t('device.empty')
  const usbId = model ? `0ecb:${model.id.toString(16).padStart(4, '0')}` : empty
  const family = model
    ? t(`device.family.${model.family}` as MessageKey)
    : empty
  const support = model
    ? model.verified
      ? t('device.support.verified')
      : t('device.support.unverified')
    : empty
  const rows = [
    { label: t('device.model'), value: model?.name ?? empty },
    { label: t('device.family'), value: family },
    { label: t('device.support'), value: support },
    { label: t('device.serial'), value: status.serial ?? empty },
    { label: t('device.firmware'), value: status.firmware ?? empty },
    { label: t('device.usbId'), value: usbId },
  ]

  return (
    <div className="flex flex-col gap-3">
      <PanelCard title={t('device.title')}>
        <dl className="border-t border-border">
          {rows.map(row => (
            <div
              key={row.label}
              className="flex items-baseline justify-between gap-4 border-b border-border py-2.5">
              <dt className="text-[13px] text-muted-foreground">{row.label}</dt>
              <dd className="num max-w-[65%] text-right text-[13px] break-words">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        {snapshot.connection === 'no-access' ? (
          <p className="mt-3 text-xs text-pretty text-muted-foreground">
            {t('status.noAccessDetail')}
          </p>
        ) : null}
      </PanelCard>

      <p className="mt-2 border-t border-border px-1 pt-4 text-xs text-pretty text-muted-foreground">
        {t('device.about')}
      </p>
    </div>
  )
}
