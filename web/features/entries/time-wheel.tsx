import { type KeyboardEvent, useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { wheelHours, wheelMinutes } from '@/features/entries/lengths'
import { cn } from '@/lib/utils'

// How long a column rests after a swipe before the centered row is picked.
const settleMs = 120

function twoDigits(value: number) {
  return String(value).padStart(2, '0')
}

function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

interface ColumnProps {
  label: string
  values: readonly number[]
  value: number
  onPick: (value: number) => void
}

/**
 * One wheel column, a listbox on scroll-snap. A swipe picks the row it rests
 * on, and a tap or an arrow key picks a row and scrolls it to the middle.
 */
function Column({ label, values, value, onPick }: ColumnProps) {
  const ids = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const settleRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Set while the column scrolls itself, so its own scroll picks nothing.
  const steeringRef = useRef(false)
  const index = values.indexOf(value)
  const optionId = (at: number) => `${ids}-${values[at]}`

  useEffect(() => {
    const list = listRef.current
    const option = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (list == null || option == null) return
    const top = option.offsetTop - (list.clientHeight - option.offsetHeight) / 2
    if (Math.abs(list.scrollTop - top) < 1) return
    steeringRef.current = true
    if (typeof list.scrollTo === 'function') {
      list.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' })
    } else {
      list.scrollTop = top
    }
  }, [value])

  useEffect(() => () => clearTimeout(settleRef.current), [])

  function settle() {
    const list = listRef.current
    if (list == null) return
    if (steeringRef.current) {
      steeringRef.current = false
      return
    }
    const middle = list.scrollTop + list.clientHeight / 2
    const rows = [...list.querySelectorAll<HTMLElement>('[role="option"]')]
    let nearest = index
    let gap = Infinity
    rows.forEach((row, at) => {
      const distance = Math.abs(row.offsetTop + row.offsetHeight / 2 - middle)
      if (distance < gap) {
        gap = distance
        nearest = at
      }
    })
    if (nearest !== index) onPick(values[nearest])
  }

  function onScroll() {
    clearTimeout(settleRef.current)
    settleRef.current = setTimeout(settle, settleMs)
  }

  function onKeyDown(event: KeyboardEvent) {
    const moves: Record<string, number> = {
      ArrowUp: index - 1,
      ArrowDown: index + 1,
      Home: 0,
      End: values.length - 1,
    }
    const next = moves[event.key]
    if (next === undefined) return
    event.preventDefault()
    if (next >= 0 && next < values.length && next !== index) {
      onPick(values[next])
    }
  }

  return (
    <div
      ref={listRef}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={index < 0 ? undefined : optionId(index)}
      onKeyDown={onKeyDown}
      onScroll={onScroll}
      className="relative h-[calc(var(--spacing-target)*3)] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-lg py-target [scrollbar-width:none] outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-scrollbar]:hidden"
    >
      {values.map((option, at) => (
        <div
          key={option}
          id={optionId(at)}
          role="option"
          aria-selected={option === value}
          onClick={() => {
            if (option !== value) onPick(option)
          }}
          className={cn(
            'flex h-target snap-center items-center justify-center rounded-lg text-lg font-extrabold text-muted-foreground tabular-nums',
            option === value && 'bg-primary text-primary-foreground',
          )}
        >
          {twoDigits(option)}
        </div>
      ))}
    </div>
  )
}

interface TimeWheelProps {
  /** The start as `HH:MM`. */
  value: string
  onChange: (value: string) => void
}

/**
 * The exact start, as an hour wheel and a minute wheel in 5-minute steps. A
 * start's own minute off the step shows in order, so an edit keeps it until
 * a person moves it.
 */
export function TimeWheel({ value, onChange }: TimeWheelProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const hour = Number(value.slice(0, 2))
  const minute = Number(value.slice(3, 5))

  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="flex flex-col gap-2 rounded-xl border-2 border-input bg-card p-3"
    >
      <p id={headingId} className="text-sm font-extrabold">
        {t('entries.exactTime')}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Column
          label={t('entries.hour')}
          values={wheelHours}
          value={hour}
          onPick={(next) => onChange(`${twoDigits(next)}:${twoDigits(minute)}`)}
        />
        <span aria-hidden="true" className="text-lg font-extrabold">
          :
        </span>
        <Column
          label={t('entries.minute')}
          values={wheelMinutes(minute)}
          value={minute}
          onPick={(next) => onChange(`${twoDigits(hour)}:${twoDigits(next)}`)}
        />
      </div>
    </div>
  )
}
