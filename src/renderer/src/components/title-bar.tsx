import { CopyIcon, MinusIcon, SquareIcon, XIcon } from 'lucide-react'

import iconUrl from '@/assets/icon.png'
import { LOCALES, useI18n } from '@/lib/i18n'
import { useWindowMaximized } from '@/lib/use-window-maximized'
import { cn } from '@/lib/utils'
import type { Locale } from '../../../shared/types'

export interface TitleBarProps {
  locale: Locale
  onLocaleChange: (locale: Locale) => void
}

export function TitleBar({ locale, onLocaleChange }: TitleBarProps) {
  const { t } = useI18n()
  const maximized = useWindowMaximized()

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: barra de título arrastável nativa do Electron; duplo clique maximiza via API
    <header
      data-slot="title-bar"
      className="app-region-drag relative z-40 flex h-9 shrink-0 items-center justify-between border-b border-border bg-background pl-3 text-foreground select-none"
      onDoubleClick={() => void window.api?.toggleMaximize?.()}>
      <div className="flex min-w-0 items-center gap-2">
        <img
          src={iconUrl}
          alt=""
          className="size-5 rounded-[5px] object-contain"
        />
        <span className="truncate text-[13px] font-semibold tracking-tight">
          {t('app.name')}
        </span>
      </div>

      <div className="app-region-no-drag flex h-full shrink-0 items-stretch">
        <fieldset
          aria-label={t('locale.label')}
          className="m-0 my-auto mr-2 flex min-w-0 items-center rounded-md border border-border bg-card p-0.5">
          {LOCALES.map(item => {
            const active = item.value === locale
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                title={item.label}
                onClick={() => onLocaleChange(item.value)}
                className={cn(
                  'h-6 cursor-pointer rounded px-2 text-[11px] font-semibold tracking-wide transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-popover text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}>
                {item.short}
              </button>
            )
          })}
        </fieldset>

        <button
          type="button"
          aria-label={t('window.minimize')}
          onClick={() => void window.api?.minimize?.()}
          className="grid w-11 cursor-pointer place-items-center text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          <MinusIcon className="size-4" />
        </button>
        <button
          type="button"
          aria-label={maximized ? t('window.restore') : t('window.maximize')}
          onClick={() => void window.api?.toggleMaximize?.()}
          className="grid w-11 cursor-pointer place-items-center text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          {maximized ? (
            <CopyIcon className="size-3.5" />
          ) : (
            <SquareIcon className="size-3" />
          )}
        </button>
        <button
          type="button"
          aria-label={t('window.close')}
          onClick={() => void window.api?.closeWindow?.()}
          className="grid w-11 cursor-pointer place-items-center text-muted-foreground transition-colors outline-none hover:bg-destructive hover:text-destructive-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          <XIcon className="size-4" />
        </button>
      </div>
    </header>
  )
}
