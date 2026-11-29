import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/** One card of a grouped form, its rows divided by hairlines. */
export function FormRows({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'flex flex-col divide-y-[1.5px] divide-border overflow-hidden rounded-3xl border-[1.5px] border-border bg-card',
        className,
      )}
    >
      {children}
    </div>
  )
}

interface FormRowProps {
  /** Rings the row in the error color, for the field at fault inside it. */
  invalid?: boolean
  /** Puts the label on its own line above the control. */
  stacked?: boolean
  className?: string
  children: ReactNode
}

/**
 * One row of a grouped form, a label and its control on one line, or stacked.
 * The row draws the focus ring for a borderless field inside it.
 */
export function FormRow({
  invalid = false,
  stacked = false,
  className,
  children,
}: FormRowProps) {
  return (
    <div
      className={cn(
        'flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2',
        stacked && 'flex-col items-stretch py-3',
        invalid
          ? 'shadow-[inset_0_0_0_2px_var(--err)]'
          : 'has-[input:focus-visible,textarea:focus-visible]:shadow-[inset_0_0_0_2px_var(--ring)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * The field a row holds, with no edge of its own since the row draws one. It
 * sizes to its text, so a long value wraps under the label rather than clipping.
 */
export const rowFieldClass =
  'h-10 max-w-full min-w-24 flex-auto bg-transparent text-right text-base outline-none field-sizing-content placeholder:text-muted-foreground'
