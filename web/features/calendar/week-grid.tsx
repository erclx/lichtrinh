import type { Entry } from '@shared/entries.ts'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { kindTone } from '@/components/kinds'
import { formatLongDate, formatTime, formatWeekday } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'

import type { CalendarDay } from './calendar-range'
import {
  addHref,
  clockOf,
  type HourBlock,
  layoutDay,
  openingMinute,
} from './hour-layout'
import { HourScroller } from './hour-scroller'
import { tripHue } from './trip-tone'

const scale = { hourPx: 44, minPx: 48 }
// The hour an empty week opens on, as an empty day does.
const emptyWeekHour = 9

const focusRing =
  'outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset'

interface WeekGridProps {
  days: CalendarDay[]
  /** The shown entries starting in the week or the day before it. */
  entries: Entry[]
  today: string
  dayHref: (date: string) => string
}

function hourLabel(hour: number) {
  return String(hour).padStart(2, '0')
}

interface Ghost {
  date: string
  minute: number
}

// A week column is narrow, so a press lands on the half hour, an hour long.
const ghostStep = 30
const ghostMinutes = 60

function onLink(target: EventTarget) {
  return target instanceof Element && target.closest('a') !== null
}

function minuteAt(clientY: number, column: Element) {
  const offset = clientY - column.getBoundingClientRect().top
  const minute =
    Math.floor(((offset / scale.hourPx) * 60) / ghostStep) * ghostStep
  return Math.min(Math.max(minute, 0), 24 * 60 - ghostStep)
}

/**
 * Seven hour columns from Monday, each entry at its own trip's wall clock. On
 * a trip day a slot follows the pointer, and a click or a tap opens the add
 * form at that half hour, as the day grid adds. A day outside every trip takes
 * no add, and a day heading opens that Day, the keyboard's way to add.
 */
export function WeekGrid({ days, entries, today, dayHref }: WeekGridProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const navigate = useNavigate()
  const [ghost, setGhost] = useState<Ghost | null>(null)
  const columns = days.map((day) => ({
    day,
    blocks: layoutDay(entries, day.date, scale),
    count: entries.filter((entry) => entry.startsOn === day.date).length,
  }))
  const openMinute = openingMinute(
    columns.flatMap(({ blocks }) => blocks),
    emptyWeekHour * 60,
  )

  function block({
    entry,
    startMinute,
    top,
    height,
    column,
    columns: of,
  }: HourBlock) {
    return (
      <Link
        key={entry.id}
        to={`/entries/${encodeURIComponent(entry.id)}`}
        className={cn(
          'absolute flex flex-col overflow-hidden rounded-md px-1.5 py-0.5 text-start text-sm',
          kindTone[entry.kind ?? 'none'],
          focusRing,
        )}
        style={{
          top: top + 1,
          height: height - 2,
          left: `calc(${(column / of) * 100}% + 2px)`,
          width: `calc(${100 / of}% - 4px)`,
        }}
      >
        <span className="truncate font-extrabold">{entry.title}</span>
        <span className="truncate">
          {formatTime(clockOf(startMinute), language)}
        </span>
      </Link>
    )
  }

  const header = (
    <ol className="grid grid-cols-7">
      {columns.map(({ day, count }) => {
        const isToday = day.date === today
        const trip = day.trips.at(-1)?.trip
        return (
          <li key={day.date} className="flex flex-col">
            <Link
              to={dayHref(day.date)}
              aria-label={[
                formatLongDate(day.date, language),
                count > 0
                  ? t('calendar.entries', { count })
                  : t('calendar.free'),
              ].join(', ')}
              aria-current={isToday ? 'date' : undefined}
              className={cn(
                'flex min-h-target flex-col items-center justify-center rounded-lg py-1',
                focusRing,
              )}
            >
              <span className="text-sm font-bold text-muted-foreground">
                {formatWeekday(day.date, language)}
              </span>
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full text-lg leading-none font-extrabold',
                  isToday && 'bg-foreground text-background',
                )}
              >
                {Number(day.date.slice(8))}
              </span>
            </Link>
            <span
              aria-hidden="true"
              className={cn(
                'h-1',
                trip === undefined ? 'bg-transparent' : tripHue(trip.color),
              )}
            />
          </li>
        )
      })}
    </ol>
  )

  return (
    <HourScroller
      hourPx={scale.hourPx}
      openMinute={openMinute}
      label={hourLabel}
      header={header}
    >
      <ol className="absolute inset-0 grid grid-cols-7">
        {columns.map(({ day, blocks }) => {
          // A date two trips share adds to the trip starting on it.
          const addTrip = day.trips.at(-1)?.trip
          const shown = addTrip !== undefined && ghost?.date === day.date
          return (
            // The press is a pointer shortcut, and the day heading above is
            // its keyboard path to the Day's free-hour links.
            <li
              key={day.date}
              aria-label={formatLongDate(day.date, language)}
              onPointerMove={(event) => {
                if (
                  addTrip === undefined ||
                  event.pointerType === 'touch' ||
                  onLink(event.target)
                ) {
                  setGhost(null)
                  return
                }
                const minute = minuteAt(event.clientY, event.currentTarget)
                if (ghost?.date !== day.date || ghost.minute !== minute) {
                  setGhost({ date: day.date, minute })
                }
              }}
              onPointerLeave={() => setGhost(null)}
              onClick={(event) => {
                if (addTrip === undefined || onLink(event.target)) return
                const minute = minuteAt(event.clientY, event.currentTarget)
                void navigate(addHref(addTrip, day.date, minute, ghostMinutes))
              }}
              className={cn(
                'relative border-s border-border',
                addTrip !== undefined && 'cursor-pointer',
              )}
            >
              {blocks.map(block)}
              {shown && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0.5 z-20 flex items-center justify-center rounded-md border-2 border-dashed border-foreground bg-card/70 px-1 text-center text-xs font-extrabold"
                  style={{
                    top: (ghost.minute / 60) * scale.hourPx,
                    height: (ghostMinutes / 60) * scale.hourPx,
                  }}
                >
                  {t('calendar.addAtShort', {
                    time: formatTime(clockOf(ghost.minute), language),
                  })}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </HourScroller>
  )
}
