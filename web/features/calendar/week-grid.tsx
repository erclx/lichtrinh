import type { Entry } from '@shared/entries.ts'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { kindTone } from '@/components/kinds'
import { formatLongDate, formatTime, formatWeekday } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'

import type { CalendarDay } from './calendar-range'
import { clockOf, type HourBlock, layoutDay } from './hour-layout'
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

/**
 * Seven hour columns from Monday, each entry at its own trip's wall clock. A
 * day heading opens that Day, where a tap or a drag adds, so the week adds
 * nothing itself.
 */
export function WeekGrid({ days, entries, today, dayHref }: WeekGridProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const columns = days.map((day) => ({
    day,
    blocks: layoutDay(entries, day.date, scale),
    count: entries.filter((entry) => entry.startsOn === day.date).length,
  }))
  const starts = columns.flatMap(({ blocks }) =>
    blocks
      .filter(({ startMinute }) => startMinute > 0)
      .map(({ startMinute }) => startMinute),
  )
  const openMinute =
    starts.length > 0 ? Math.min(...starts) : emptyWeekHour * 60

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
        {columns.map(({ day, blocks }) => (
          <li
            key={day.date}
            aria-label={formatLongDate(day.date, language)}
            className="relative border-s border-border"
          >
            {blocks.map(block)}
          </li>
        ))}
      </ol>
    </HourScroller>
  )
}
