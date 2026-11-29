import { sumCosts } from '@shared/budget.ts'
import type { Entry } from '@shared/entries.ts'
import { localDate, nowInZone } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'
import { type ReactNode, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'

import { useTrip } from '@/calendar-data/queries'
import { DayList } from '@/components/day-list'
import { dayRows } from '@/components/day-state'
import { HomeEstimate } from '@/components/home-estimate'
import { LoadFailed } from '@/components/load-failed'
import { RefreshFailed } from '@/components/refresh-failed'
import { Button, buttonVariants } from '@/components/ui/button'
import { useNow } from '@/hooks/use-now'
import { formatLongDate, formatMoney } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { ApiFailure } from '@/lib/api'
import { datesBetween } from '@/lib/trip-days'
import { cn } from '@/lib/utils'
import { useOnline } from '@/offline/connection'
import { offlineReasonId, waitingClass } from '@/offline/offline-card'
import { ChevronIcon, PlusIcon } from '@/shell/icons'
import { PageHeader } from '@/shell/page-header'

import { DayStrip } from './day-strip'

interface DayViewProps {
  /** The day's trip, or null for a day on Today that sits outside every trip. */
  trip: Trip | null
  entries: Entry[]
  date: string
  /** The date the strip marks as today, and the one Today's pill returns to. */
  today: string
  /** Whether a strip day falls in a trip, which a day outside draws dashed. */
  inTrip: (date: string) => boolean
  /** Where a strip day leads, keeping Today on Today and a trip's day drilled. */
  dayHref: (date: string) => string
  /** Whether the page is Today, which has no Back since it is a top place. */
  isHome?: boolean
  /** A control after Add, such as the account initial Today shows on a phone. */
  account?: ReactNode
  /** Whether the last refresh failed, so the day shown may be out of date. */
  stale?: boolean
  /** A card under the title, such as Today's offer of the tutorial. */
  notice?: ReactNode
}

function tripPathOf(trip: Trip) {
  return `/trips/${encodeURIComponent(trip.id)}`
}

function addPathOf(trip: Trip, date: string) {
  return `/entries/new?${new URLSearchParams({ trip: trip.id, date })}`
}

function covers(trip: Trip | null, date: string): trip is Trip {
  return trip !== null && trip.startsOn <= date && date <= trip.endsOn
}

/**
 * One day: its date with Add, the trip and day number, the day's estimated
 * cost, the strip of days around it, and the day's one list. A day outside
 * its trip keeps the date and the strip, and its Add waits with the reason.
 */
export function DayView({
  trip,
  entries,
  date,
  today,
  inTrip,
  dayHref,
  isHome = false,
  account,
  stale = false,
  notice,
}: DayViewProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const now = useNow()
  const online = useOnline()
  const outsideId = useId()
  const inside = covers(trip, date)
  const rows = dayRows(entries, date, now)
  const dayCost = sumCosts(rows.map(({ entry }) => entry))
  const longDate = formatLongDate(date, language)
  const addClass = 'size-target px-0 min-[480px]:w-auto min-[480px]:px-6'
  const addLabel = (
    <>
      <PlusIcon className="size-7" />
      <span className="hidden min-[480px]:inline">{t('day.add')}</span>
    </>
  )

  let backTo: string | undefined
  if (!isHome) backTo = trip === null ? '/trips' : tripPathOf(trip)

  const add =
    online && inside ? (
      <Link
        to={addPathOf(trip, date)}
        aria-label={t('day.addOn', { date: longDate })}
        data-tutorial-target="add"
        className={cn(buttonVariants(), addClass)}
      >
        {addLabel}
      </Link>
    ) : (
      // Add waits offline or outside a trip, and a sentence on the page says why.
      <Button
        disabled
        focusableWhenDisabled
        aria-label={t('day.addOn', { date: longDate })}
        aria-describedby={inside ? offlineReasonId : outsideId}
        className={cn(addClass, waitingClass)}
      >
        {addLabel}
      </Button>
    )

  return (
    <>
      <PageHeader
        title={longDate}
        backTo={backTo}
        action={
          <>
            {add}
            {account}
          </>
        }
      />

      <RefreshFailed show={stale} />

      {notice}

      {inside && <TripLine trip={trip} date={date} dayCost={dayCost} />}

      <DayStrip
        date={date}
        today={today}
        inTrip={inTrip}
        dayHref={dayHref}
        todayHref={isHome ? '/' : undefined}
      />

      {inside ? (
        <DayList
          rows={rows}
          currency={trip.currency}
          addTo={addPathOf(trip, date)}
          nowFirst={date === today}
        />
      ) : (
        <p
          id={outsideId}
          className="rounded-xl border-[2.5px] border-dashed border-border p-6 text-center text-base text-muted-foreground"
        >
          {trip === null ? t('day.outsideTrips') : t('day.notInTrip')}
        </p>
      )}
    </>
  )
}

interface TripLineProps {
  trip: Trip
  date: string
  dayCost: number | null
}

/** The trip and day number, opening the trip, over the day's estimated cost. */
function TripLine({ trip, date, dayCost }: TripLineProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const days = datesBetween(trip.startsOn, trip.endsOn)
  return (
    <div className="flex flex-col gap-1 pb-4">
      <Link
        to={tripPathOf(trip)}
        className="inline-flex min-h-target items-center gap-1 self-start rounded-lg text-base font-bold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {t('day.tripDay', {
          trip: trip.name,
          number: days.indexOf(date) + 1,
          total: days.length,
        })}
        <ChevronIcon className="size-5 shrink-0" />
      </Link>
      {dayCost !== null && (
        <p className="text-base text-muted-foreground">
          {t('day.estimated')}:{' '}
          <b className="text-foreground">
            {formatMoney(dayCost, trip.currency, language)}
          </b>
          <HomeEstimate
            amountMinor={dayCost}
            currency={trip.currency}
            homeCurrency={trip.homeCurrency}
            className="before:content-['_·_']"
          />
        </p>
      )}
    </div>
  )
}

/**
 * The drilled day route, `/trips/:tripId/days/:date`, reached from the trip
 * page with Back to it and Trips lit. Its strip stays on this route, and a
 * day past the trip opens empty rather than blank.
 */
export function DayPage() {
  const { t } = useTranslation()
  const now = useNow()
  const { tripId, date } = useParams()
  const query = useTrip(tripId)
  const day = localDate.safeParse(date)

  if (query.isPending) {
    return (
      <>
        <PageHeader title={t('nav.trips')} backTo="/trips" />
        <p role="status" className="text-base text-muted-foreground">
          {t('shell.loading')}
        </p>
      </>
    )
  }

  if (query.isError && query.data === undefined) {
    const missing =
      query.error instanceof ApiFailure && query.error.code === 'not_found'
    return (
      <>
        <PageHeader title={t('nav.trips')} backTo="/trips" />
        {missing ? (
          <p className="text-base text-muted-foreground">
            {t('trips.notFound')}
          </p>
        ) : (
          <LoadFailed
            message={t('day.loadFailed')}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        )}
      </>
    )
  }

  const { trip, entries } = query.data
  if (!day.success) {
    return (
      <>
        <PageHeader title={trip.name} backTo={tripPathOf(trip)} />
        <p className="text-base text-muted-foreground">{t('day.notInTrip')}</p>
      </>
    )
  }

  return (
    <DayView
      trip={trip}
      entries={entries}
      date={day.data}
      today={nowInZone(now, trip.timeZone).date}
      inTrip={(other) => covers(trip, other)}
      dayHref={(other) => `${tripPathOf(trip)}/days/${other}`}
      stale={query.isError}
    />
  )
}
