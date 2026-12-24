import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/lib/utils'

export interface PanelCardProps
  extends Omit<ComponentProps<'section'>, 'title'> {
  title?: ReactNode
  hint?: ReactNode
  aside?: ReactNode
}

export function PanelCard({
  title,
  hint,
  aside,
  children,
  className,
  ...props
}: PanelCardProps) {
  return (
    <section
      data-slot="panel-card"
      className={cn('rounded-xl border border-border bg-card p-4', className)}
      {...props}>
      {title || aside ? (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? (
              <h3 className="text-[13px] font-semibold tracking-tight text-foreground">
                {title}
              </h3>
            ) : null}
            {hint ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
            ) : null}
          </div>
          {aside ? <div className="shrink-0">{aside}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  )
}
