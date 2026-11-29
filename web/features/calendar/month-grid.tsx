import type { Entry } from '@shared/entries.ts'
import type { Trip } from '@shared/trips.ts'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { kindTone } from '@/components/kinds'
import { useMediaQuery } from '@/hooks/use-media-query'
import { formatLongDate, formatTime, weekdayLabels } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'

import type { CalendarDay } from './calendar-range'
import { tripHue } from './trip-tone'

interface MonthGridProps {
  weeks: CalendarDay[][]
  /** The shown entries starting anywhere in the weeks drawn. */
  entries: Entry[]
  today: string
  /** The day the address holds, which a phone lists under the grid. */
  picked: string
  /** Where a day leads from 480px, being its Day view. */
  dayHref: (date: string) => string
  /** Where a day leads on a phone, picking it in place. */
  pickHref: (date: string) => string
  /** Where the empty month's way back leads, absent when no trip here is hidden. */
  showAllHref?: string
}

/** One trip's run of days across one week row, clipped to the month. */
interface Bar {
  trip: Trip
  first: number
  last: number
  /** Whether the trip runs on past the row's start or end, which squares it. */
  before: boolean
  after: boolean
  lane: number
}

function barsOf(week: CalendarDay[]): Bar[] {
  const runs = new Map<string, Omit<Bar, 'lane'>>()
  week.forEach((day, index) => {
    if (!day.inMonth) return
    for (const { trip, starts, ends } of day.trips) {
      const run = runs.get(trip.id)
      if (run === undefined) {
        runs.set(trip.id, {
          trip,
          first: index,
          last: index,
          before: !starts,
          after: !ends,
        })
      } else {
        run.last = index
        run.after = !ends
      }
    }
  })
  // A trip ending on the day the next starts shares that column, so it takes
  // the next free lane down.
  const laneEnds: number[] = []
  return [...runs.values()]
    .sort((a, b) => a.first - b.first)
    .map((run) => {
      let lane = laneEnds.findIndex((end) => end < run.first)
      if (lane === -1) lane = laneEnds.length
      laneEnds[lane] = run.last
      return { ...run, lane }
    })
}

function byStart(a: Entry, b: Entry) {
  return a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id)
}

function hasTrip(weeks: CalendarDay[][]) {
  return weeks.some((week) =>
    week.some((day) => day.inMonth && day.trips.length > 0),
  )
}

/**
 * A Monday-first month, each trip one bar in its hue across its days, squared
 * where it runs into the next row. From 480px a day lists its first titles,
 * two below 1024px and three above, then how many more. A phone keeps a dot
 * and a thin trip line, and lists the picked day under the grid.
 */
export function MonthGrid({
  weeks,
  entries,
  today,
  picked,
  dayHref,
  pickHref,
  showAllHref,
}: MonthGridProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const wide = useMediaQuery('(min-width: 480px)')

  const onDate = new Map<string, Entry[]>()
  for (const entry of [...entries].sort(byStart)) {
    onDate.set(entry.startsOn, [...(onDate.get(entry.startsOn) ?? []), entry])
  }

  function titles(dayEntries: Entry[]) {
    const extra = (shown: number) => dayEntries.length - shown
    return (
      <>
        {dayEntries.slice(0, 3).map((entry, index) => (
          <span
            key={entry.id}
            className={cn(
              'truncate rounded-sm px-1 text-xs leading-snug',
              kindTone[entry.kind ?? 'none'],
              index === 2 && 'hidden min-[1024px]:block',
            )}
          >
            {formatTime(entry.startTime, language)} {entry.title}
          </span>
        ))}
        {extra(2) > 0 && (
          <span className="px-1 text-xs font-extrabold text-muted-foreground min-[1024px]:hidden">
            {t('calendar.more', { count: extra(2) })}
          </span>
        )}
        {extra(3) > 0 && (
          <span className="hidden px-1 text-xs font-extrabold text-muted-foreground min-[1024px]:block">
            {t('calendar.more', { count: extra(3) })}
          </span>
        )}
      </>
    )
  }

  function weekRow(week: CalendarDay[]) {
    const bars = barsOf(week)
    const lanes = Math.max(...bars.map(({ lane }) => lane + 1), 0)
    const lastRow = lanes + 2
    return (
      <div
        key={week[0].date}
        className="grid grid-cols-7 border-t-[1.5px] border-border first:border-t-0 min-h-12 min-[480px]:min-h-28 min-[1024px]:min-h-30"
        style={{
          gridTemplateRows: `${wide ? '2rem' : '2.5rem'} repeat(${lanes}, auto) 1fr`,
        }}
      >
        {week.map((day, index) => {
          const column = index + 1
          const isToday = day.date === today
          const dayEntries = onDate.get(day.date) ?? []
          const number = (
            <span
              className={cn(
                'pointer-events-none relative z-10 flex text-sm font-extrabold',
                wide ? 'px-2 pt-1.5' : 'justify-center pt-2',
                !day.inMonth && 'font-semibold text-muted-foreground',
              )}
              style={{ gridColumn: column, gridRow: 1 }}
            >
              <span
                className={cn(
                  'flex size-6.5 items-center justify-center rounded-full',
                  wide && '-ms-1 -mt-0.5',
                  isToday && 'bg-primary text-primary-foreground',
                )}
              >
                {Number(day.date.slice(8))}
              </span>
            </span>
          )
          if (!day.inMonth) {
            return (
              <span key={day.date} aria-hidden="true" className="contents">
                <span
                  className={cn(
                    'border-s-[1.5px] border-border',
                    index === 0 && 'border-s-0',
                  )}
                  style={{ gridColumn: column, gridRow: `1 / ${lastRow + 1}` }}
                />
                {number}
              </span>
            )
          }
          const label = [
            formatLongDate(day.date, language),
            ...day.trips.map(({ trip }) => trip.name),
            dayEntries.length > 0
              ? t('calendar.entries', { count: dayEntries.length })
              : null,
          ]
            .filter((part) => part !== null)
            .join(', ')
          return (
            <span key={day.date} className="contents">
              <Link
                to={wide ? dayHref(day.date) : pickHref(day.date)}
                replace={!wide}
                aria-label={label}
                aria-current={isToday ? 'date' : undefined}
                className={cn(
                  'border-s-[1.5px] border-border outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
                  index === 0 && 'border-s-0',
                  !wide && day.date === picked && 'bg-muted',
                )}
                style={{ gridColumn: column, gridRow: `1 / ${lastRow + 1}` }}
              />
              {number}
              {dayEntries.length > 0 &&
                (wide ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none relative z-10 flex min-w-0 flex-col gap-0.5 px-1 pb-1.5"
                    style={{ gridColumn: column, gridRow: lastRow }}
                  >
                    {titles(dayEntries)}
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none relative z-10 my-1.5 size-1.5 justify-self-center rounded-full bg-foreground"
                    style={{ gridColumn: column, gridRow: lastRow }}
                  />
                ))}
            </span>
          )
        })}
        {bars.map((bar) => (
          <span
            key={bar.trip.id}
            aria-hidden="true"
            className={cn(
              'pointer-events-none relative z-10 flex items-center overflow-hidden text-primary-foreground',
              tripHue(bar.trip.color),
              wide
                ? 'mx-1 mb-1 h-5.5 rounded-md px-2'
                : 'mx-1.5 my-0.5 h-1 rounded-full',
              bar.before && 'ms-0 rounded-s-none',
              bar.after && 'me-0 rounded-e-none',
            )}
            style={{
              gridColumn: `${bar.first + 1} / ${bar.last + 2}`,
              gridRow: bar.lane + 2,
            }}
          >
            {wide && (
              <span className="truncate text-xs font-extrabold">
                {bar.trip.name}
              </span>
            )}
          </span>
        ))}
      </div>
    )
  }

  const pickedEntries = onDate.get(picked) ?? []
  const pickedTrips = weeks
    .flat()
    .find((day) => day.date === picked)
    ?.trips.map(({ trip }) => trip.name)

  return (
    <div className="flex flex-col gap-3">
      <div>
        <div
          aria-hidden="true"
          className={cn(
            'grid grid-cols-7 border-b-[1.5px] border-border py-2 text-sm font-extrabold text-muted-foreground',
            wide ? 'px-0' : 'text-center',
          )}
        >
          {weekdayLabels(language).map((weekday) => (
            <span key={weekday} className={cn(wide && 'px-2')}>
              {weekday}
            </span>
          ))}
        </div>
        {weeks.map(weekRow)}
      </div>

      {!hasTrip(weeks) && (
        <div className="flex flex-col items-start gap-2 px-1">
          <p className="text-base text-muted-foreground">
            {showAllHref === undefined
              ? t('calendar.noTripMonth')
              : t('calendar.allHiddenMonth')}
          </p>
          {showAllHref !== undefined && (
            <Link
              to={showAllHref}
              className="inline-flex min-h-target items-center rounded-lg text-base font-bold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {t('calendar.showAll')}
            </Link>
          )}
        </div>
      )}

      {!wide && (
        <section className="flex flex-col gap-1 px-1" aria-live="polite">
          <h3 className="flex flex-wrap items-center justify-between gap-x-3 font-heading text-base font-extrabold">
            <span>
              {[formatLongDate(picked, language), ...(pickedTrips ?? [])].join(
                ' · ',
              )}
            </span>
            <Link
              to={dayHref(picked)}
              className="inline-flex min-h-target items-center rounded-lg text-sm font-bold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {t('calendar.openThisDay')}
            </Link>
          </h3>
          {pickedEntries.length === 0 ? (
            <p className="text-base text-muted-foreground">
              {t('calendar.nothingPlanned')}
            </p>
          ) : (
            <ul className="flex flex-col divide-y-[1.5px] divide-border">
              {pickedEntries.map((entry) => (
                <li key={entry.id}>
                  <Link
                    to={`/entries/${encodeURIComponent(entry.id)}`}
                    className="flex min-h-target items-center gap-3 rounded-lg py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <b className="w-14 flex-none font-extrabold">
                      {formatTime(entry.startTime, language)}
                    </b>
                    <span className="min-w-0 break-words">{entry.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
