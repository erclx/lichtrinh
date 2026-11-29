import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

interface HourScrollerProps {
  hourPx: number
  /** The minute of the day the grid scrolls to as it opens. */
  openMinute: number
  /** Each hour's rail label, `HH:00` unless given. */
  label?: (hour: number) => string
  /** A row pinned above the hours as they scroll, such as a week's day headings. */
  header?: ReactNode
  /** The lane or lanes the entries draw in, 24 hours tall. */
  children: ReactNode
  className?: string
}

const hours = Array.from({ length: 24 }, (_, hour) => hour)

// The quarter hour before the opening hour, so its label and line show.
function openTop(minute: number, hourPx: number) {
  return Math.max(0, (Math.floor(minute / 60) - 0.25) * hourPx)
}

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, '0')}:00`
}

/**
 * The frame of an hour grid: a rail of hours beside its lanes. From 768px it
 * scrolls in its own box, so the view switch above stays in reach. It opens on
 * `openMinute`, since a day opening at midnight shows empty early hours.
 */
export function HourScroller({
  hourPx,
  openMinute,
  label = hourLabel,
  header,
  children,
  className,
}: HourScrollerProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLSpanElement>(null)
  // Read once, so the now line's tick never scrolls the grid under a reader.
  const [initialMinute] = useState(openMinute)

  // A box that scrolls takes the offset, and on a phone, where the hours draw
  // at full height, the page scrolls to the opening hour instead.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (scroller === null) return
    if (scroller.scrollHeight > scroller.clientHeight) {
      scroller.scrollTop = openTop(initialMinute, hourPx)
      return
    }
    anchorRef.current?.scrollIntoView?.({ block: 'start' })
  }, [initialMinute, hourPx])

  return (
    <div
      ref={scrollerRef}
      className={cn(
        'md:max-h-[max(24rem,calc(100dvh-24rem))] md:overflow-y-auto',
        className,
      )}
    >
      {header !== undefined && (
        <div className="sticky top-0 z-10 grid grid-cols-[3rem_1fr] bg-card">
          <span />
          {header}
        </div>
      )}
      <div className="grid grid-cols-[3rem_1fr] py-3">
        <div aria-hidden="true" className="relative">
          {hours.map((hour) => (
            <span
              key={hour}
              className="absolute inset-x-0 -translate-y-1/2 pe-2 text-end text-sm font-bold text-muted-foreground tabular-nums"
              style={{ top: hour * hourPx }}
            >
              {label(hour)}
            </span>
          ))}
        </div>
        <div className="relative" style={{ height: 24 * hourPx }}>
          {hours.map((hour) => (
            <span
              key={hour}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-border"
              style={{ top: hour * hourPx }}
            />
          ))}
          <span
            ref={anchorRef}
            aria-hidden="true"
            className="absolute"
            style={{ top: openTop(initialMinute, hourPx) }}
          />
          {children}
        </div>
      </div>
    </div>
  )
}
