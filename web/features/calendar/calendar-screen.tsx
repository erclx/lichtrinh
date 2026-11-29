import type { Entry } from '@shared/entries.ts'
import { localDate, nowInZone } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { useEntries, useTrips } from '@/calendar-data/queries'
import { DayList } from '@/components/day-list'
import { dayRows } from '@/components/day-state'
import { LoadFailed } from '@/components/load-failed'
import { RefreshFailed } from '@/components/refresh-failed'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useNow } from '@/hooks/use-now'
import { formatDateSpan, formatLongDate, formatMonthTitle } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'
import { ChevronIcon } from '@/shell/icons'
import { PageHeader } from '@/shell/page-header'

import {
  addDays,
  monthWeeks,
  shiftMonth,
  tripsOn,
  tripsTouching,
  weekDays,
} from './calendar-range'
import { MonthGrid } from './month-grid'
import { TripLegend } from './trip-legend'
import { WeekRows } from './week-rows'
import { YearGrid } from './year-grid'

// The toggle's order, shortest span first, while the tab opens on Month.
const calendarView = z.enum(['day', 'week', 'month', 'year'])
type CalendarView = z.infer<typeof calendarView>

const hiddenIds = z.array(z.string().min(1)).catch([])

interface CalendarAddress {
  view: CalendarView
  date: string
  /** The ids of the trips the legend's ticks hide. */
  hide: string[]
}

function hrefOf({ view, date, hide }: CalendarAddress) {
  const search = new URLSearchParams({ view, date })
  for (const id of hide) search.append('hide', id)
  return `/calendar?${search}`
}

/** The device's own date, since the calendar spans zones and none is a trip's. */
function deviceToday(now: Date) {
  return nowInZone(now, Intl.DateTimeFormat().resolvedOptions().timeZone).date
}

const navClass =
  'relative flex size-12 flex-none items-center justify-center rounded-full bg-muted outline-none after:absolute after:-inset-2 focus-visible:ring-3 focus-visible:ring-ring/50'

interface PeriodNavProps {
  title: string
  previous: { to: string; label: string }
  next: { to: string; label: string }
}

function PeriodNav({ title, previous, next }: PeriodNavProps) {
  return (
    <div className="flex min-w-0 flex-[1_1_16rem] items-center justify-between gap-3">
      <Link to={previous.to} aria-label={previous.label} className={navClass}>
        <ChevronLeftIcon aria-hidden="true" className="size-6" />
      </Link>
      <h2 className="text-center font-heading text-xl font-extrabold">
        {title}
      </h2>
      <Link to={next.to} aria-label={next.label} className={navClass}>
        <ChevronRightIcon aria-hidden="true" className="size-6" />
      </Link>
    </div>
  )
}

interface CalendarDayViewProps {
  date: string
  trips: Trip[]
  entries: Entry[]
  now: Date
  showAllHref?: string
}

/** Each trip on the date with its day list, or a way on when none falls there. */
function CalendarDayView({
  date,
  trips,
  entries,
  now,
  showAllHref,
}: CalendarDayViewProps) {
  const { t } = useTranslation()
  const onDay = tripsOn(date, trips)

  if (onDay.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border-[2.5px] border-dashed border-border p-6 text-center">
        <p className="text-base text-muted-foreground">
          {t('calendar.noTripDay')}
        </p>
        <Link
          to={showAllHref ?? '/trips/new'}
          className="inline-flex min-h-target items-center rounded-lg text-base font-bold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {showAllHref === undefined
            ? t('trips.newTrip')
            : t('calendar.showAll')}
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {onDay.map(({ trip }) => {
        const dayPath = `/trips/${encodeURIComponent(trip.id)}/days/${date}`
        return (
          <section key={trip.id} className="flex flex-col gap-2">
            <Link
              to={dayPath}
              aria-label={t('calendar.openDay', { trip: trip.name })}
              className="inline-flex min-h-target items-center gap-1 self-start rounded-lg text-base font-bold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {trip.name}
              <ChevronIcon className="size-5 shrink-0" />
            </Link>
            <DayList
              rows={dayRows(
                entries.filter((entry) => entry.tripId === trip.id),
                date,
                now,
              )}
              currency={trip.currency}
              addTo={`/entries/new?${new URLSearchParams({ trip: trip.id, date })}`}
            />
          </section>
        )
      })}
    </div>
  )
}

/**
 * The Calendar tab: every trip on one day, week, month, or year, with any
 * trip hidden from the legend. The view, the date, and the hidden trips live in
 * the address, so a reload and Back return to the same place.
 */
export function CalendarScreen() {
  const { t } = useTranslation()
  const language = useLanguage()
  const now = useNow()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const trips = useTrips()

  const allTrips = trips.data ?? []
  const requested = [...new Set(hiddenIds.parse(search.getAll('hide')))]
  // An id no trip holds drops once the trips load, so it never filters.
  const hide =
    trips.data === undefined
      ? requested
      : requested.filter((id) => allTrips.some((trip) => trip.id === id))
  const hidden = new Set(hide)
  const shown = allTrips.filter((trip) => !hidden.has(trip.id))
  const today = deviceToday(now)
  const view = calendarView.catch('month').parse(search.get('view'))
  const date = localDate.catch(today).parse(search.get('date'))
  const address: CalendarAddress = { view, date, hide }

  const year = Number(date.slice(0, 4))
  const weeks = monthWeeks(date, shown)
  const week = weekDays(date, shown)
  const ranges: Record<CalendarView, { from: string; to: string }> = {
    day: { from: date, to: date },
    week: { from: week[0].date, to: week[6].date },
    month: { from: weeks[0][0].date, to: weeks.at(-1)?.[6].date ?? date },
    year: { from: `${year}-01-01`, to: `${year}-12-31` },
  }
  const range = ranges[view]
  // The year draws trips alone, so it reads no entries.
  const entries = useEntries(
    trips.data === undefined || view === 'year' ? undefined : range,
  )
  const shownEntries = (entries.data ?? []).filter(
    (entry) => !hidden.has(entry.tripId),
  )

  const period =
    view === 'month'
      ? { from: shiftMonth(date, 0), to: addDays(shiftMonth(date, 1), -1) }
      : range
  const legendTrips = tripsTouching(period.from, period.to, allTrips)

  const go = (next: Partial<CalendarAddress>) => hrefOf({ ...address, ...next })
  const dayHref = (day: string) => go({ view: 'day', date: day })
  const showAllHref = legendTrips.some((trip) => hidden.has(trip.id))
    ? go({ hide: [] })
    : undefined
  const jumpHref = (trip: Trip) =>
    go({ date: trip.startsOn, hide: hide.filter((id) => id !== trip.id) })

  // A tick replaces the address, so Back never steps through the ticks.
  function onToggleTrip(trip: Trip, show: boolean) {
    const next = show ? hide.filter((id) => id !== trip.id) : [...hide, trip.id]
    void navigate(go({ hide: next }), { replace: true })
  }

  function onSelectView(next: string | undefined) {
    const parsed = calendarView.safeParse(next)
    if (!parsed.success) return
    void navigate(go({ view: parsed.data }))
  }

  const failed =
    (trips.isError && trips.data === undefined) ||
    (entries.isError && entries.data === undefined)

  const navs: Record<CalendarView, PeriodNavProps> = {
    day: {
      title: formatLongDate(date, language),
      previous: {
        to: go({ date: addDays(date, -1) }),
        label: t('calendar.previousDay'),
      },
      next: {
        to: go({ date: addDays(date, 1) }),
        label: t('calendar.nextDay'),
      },
    },
    week: {
      title: formatDateSpan(week[0].date, week[6].date, language),
      previous: {
        to: go({ date: addDays(date, -7) }),
        label: t('calendar.previousWeek'),
      },
      next: {
        to: go({ date: addDays(date, 7) }),
        label: t('calendar.nextWeek'),
      },
    },
    month: {
      title: formatMonthTitle(year, Number(date.slice(5, 7)), language),
      previous: {
        to: go({ date: shiftMonth(date, -1) }),
        label: t('controls.previousMonth'),
      },
      next: {
        to: go({ date: shiftMonth(date, 1) }),
        label: t('controls.nextMonth'),
      },
    },
    year: {
      title: String(year),
      previous: {
        to: go({ date: shiftMonth(date, -12) }),
        label: t('calendar.previousYear'),
      },
      next: {
        to: go({ date: shiftMonth(date, 12) }),
        label: t('calendar.nextYear'),
      },
    },
  }

  const counts = new Map<string, number>()
  for (const entry of shownEntries) {
    counts.set(entry.startsOn, (counts.get(entry.startsOn) ?? 0) + 1)
  }

  return (
    <>
      <PageHeader title={t('nav.calendar')} />

      <div className="flex flex-col gap-3">
        <TripLegend
          trips={legendTrips}
          hidden={hidden}
          jumpHref={jumpHref}
          onToggle={onToggleTrip}
        />

        <RefreshFailed show={trips.isError || entries.isError} />

        <div
          className={cn(
            'flex flex-col gap-3',
            (view === 'month' || view === 'year') &&
              'rounded-3xl border-[1.5px] border-border bg-card p-2 text-card-foreground sm:p-4',
          )}
        >
          {/* The switch wraps under the title only where the row has no room. */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-2">
            <PeriodNav {...navs[view]} />
            <ToggleGroup
              aria-label={t('calendar.views')}
              value={[view]}
              onValueChange={([next]) => onSelectView(next)}
              className="flex-[1_1_18rem] sm:max-w-md"
            >
              {calendarView.options.map((option) => (
                <ToggleGroupItem key={option} value={option}>
                  {t(`calendar.${option}`)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          {failed ? (
            <LoadFailed
              message={t('calendar.loadFailed')}
              error={trips.error ?? entries.error}
              onRetry={() => {
                void trips.refetch()
                if (entries.isError) void entries.refetch()
              }}
            />
          ) : trips.isPending || (view !== 'year' && entries.isPending) ? (
            <p role="status" className="text-base text-muted-foreground">
              {t('shell.loading')}
            </p>
          ) : view === 'year' ? (
            <YearGrid
              year={year}
              trips={shown}
              today={today}
              monthHref={(first) => go({ view: 'month', date: first })}
            />
          ) : view === 'month' ? (
            <MonthGrid
              weeks={weeks}
              entryCounts={counts}
              today={today}
              dayHref={dayHref}
              showAllHref={showAllHref}
            />
          ) : view === 'week' ? (
            <WeekRows
              days={week}
              entries={shownEntries}
              trips={shown}
              today={today}
              dayHref={dayHref}
            />
          ) : (
            <CalendarDayView
              date={date}
              trips={shown}
              entries={shownEntries}
              now={now}
              showAllHref={showAllHref}
            />
          )}
        </div>
      </div>
    </>
  )
}
