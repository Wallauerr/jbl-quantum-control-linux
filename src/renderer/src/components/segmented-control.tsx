import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
}

export interface SegmentedControlProps<T extends string>
  extends Omit<ComponentProps<'fieldset'>, 'onChange'> {
  value: T | null
  options: readonly SegmentedOption<T>[]
  onChange: (value: T) => void
  disabled?: boolean
  ariaLabel?: string
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  disabled = false,
  ariaLabel,
  className,
  ...props
}: SegmentedControlProps<T>) {
  return (
    <fieldset
      data-slot="segmented-control"
      aria-label={ariaLabel}
      className={cn(
        'm-0 flex w-full min-w-0 gap-1 rounded-lg border border-border bg-card p-1',
        disabled && 'opacity-45',
        className,
      )}
      {...props}>
      {options.map(option => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-8 flex-1 cursor-pointer rounded-md px-2 text-[13px] font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
              active &&
                'bg-popover font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--line-strong)]',
            )}>
            {option.label}
          </button>
        )
      })}
    </fieldset>
  )
}
