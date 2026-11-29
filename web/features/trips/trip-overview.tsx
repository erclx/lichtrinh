import { sumCosts } from '@shared/budget.ts'
import { nowInZone } from '@shared/trip-time.ts'
import type { TripWithEntries } from '@shared/trips.ts'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'

import { useTrip } from '@/calendar-data/queries'
import { HomeEstimate } from '@/components/home-estimate'
import { kindTone } from '@/components/kinds'
import { LoadFailed } from '@/components/load-failed'
import { RefreshFailed } from '@/components/refresh-failed'
import { Button, buttonVariants } from '@/components/ui/button'
import { calendarFileName, tripCalendar } from '@/features/trips/ics'
import { useNow } from '@/hooks/use-now'
import { formatDateSpan, formatLongDate, formatMoney } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { ApiFailure } from '@/lib/api'
import { datesBetween, daysIn } from '@/lib/trip-days'
import { cn } from '@/lib/utils'
import { ChevronIcon } from '@/shell/icons'
import { PageHeader } from '@/shell/page-header'

// Safari reads the file after the press returns, so its address outlives it.
const REVOKE_AFTER_MS = 60_000

function saveFile(file: File) {
  const href = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = href
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), REVOKE_AFTER_MS)
}

function closedByPerson(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError'
}

/**
 * Hands the file to the share sheet where it takes files, which is how the
 * home-screen app on an iPhone reaches Calendar, and saves it otherwise.
 * Answers whether it was saved, so a closed sheet says nothing.
 */
async function handOver(file: File, title: string) {
  const data = { files: [file], title }
  if (navigator.canShare?.(data)) {
    try {
      await navigator.share(data)
      return false
    } catch (error) {
      if (closedByPerson(error)) return false
    }
  }
  saveFile(file)
  return true
}

/** The trip as one `.ics` file, a one-way copy for the phone's calendar. */
function ExportToCalendar({ trip, entries }: TripWithEntries) {
  const { t } = useTranslation()
  const hint = useId()
  const [savedAs, setSavedAs] = useState<string | null>(null)

  async function onExport() {
    const calendar = tripCalendar({
      trip,
      entries,
      host: window.location.host,
      stampedAt: new Date(),
    })
    const file = new File([calendar], calendarFileName(trip.name), {
      type: 'text/calendar',
    })
    setSavedAs(null)
    if (await handOver(file, trip.name)) setSavedAs(file.name)
  }

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => void onExport()}
        aria-describedby={hint}
      >
        {t('trips.exportCalendar')}
      </Button>
      <p id={hint} className="w-full text-sm text-muted-foreground">
        {t('trips.exportHint')}
      </p>
      {savedAs !== null && (
        <p
          role="status"
          className="w-full rounded-xl bg-muted px-4 py-3 text-base break-words"
        >
          {t('trips.exportSaved', { file: savedAs })}
        </p>
      )}
    </>
  )
}

/** One trip's card with its total, then each of its days opening that day. */
export function TripOverview() {
  const { t } = useTranslation()
  const language = useLanguage()
  const now = useNow()
  const { tripId } = useParams()
  const query = useTrip(tripId)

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
          <div className="flex flex-col items-start gap-5">
            <p className="text-base text-muted-foreground">
              {t('trips.notFound')}
            </p>
            <Link to="/trips" className={cn(buttonVariants())}>
              {t('trips.allTrips')}
            </Link>
          </div>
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
  const total = sumCosts(entries)
  const today = nowInZone(now, trip.timeZone).date
  const tripPath = `/trips/${encodeURIComponent(trip.id)}`

  return (
    <>
      <PageHeader
        title={trip.name}
        backTo="/trips"
        action={
          <Link to={`${tripPath}/edit`} className={cn(buttonVariants())}>
            {t('trips.edit')}
          </Link>
        }
      />
      <RefreshFailed show={query.isError} />
      <section className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-border bg-card p-5 text-card-foreground">
        <p className="text-base text-muted-foreground">
          {[
            formatDateSpan(trip.startsOn, trip.endsOn, language),
            t('controls.dayCount', {
              count: daysIn(trip.startsOn, trip.endsOn),
            }),
            t('trips.activities', { count: entries.length }),
          ].join(' · ')}
        </p>
        {total !== null && (
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-heading text-xl font-extrabold">
              {formatMoney(total, trip.currency, language)}
            </span>
            <HomeEstimate
              amountMinor={total}
              currency={trip.currency}
              homeCurrency={trip.homeCurrency}
              className="text-base text-muted-foreground"
            />
          </p>
        )}
      </section>

      <div className="flex flex-wrap gap-2 pt-3">
        <Link
          to={`${tripPath}/budget`}
          className={cn(buttonVariants({ variant: 'secondary' }))}
        >
          {t('budget.title')}
        </Link>
        <Link
          to={`${tripPath}/history`}
          className={cn(buttonVariants({ variant: 'secondary' }))}
        >
          {t('history.title')}
        </Link>
        <ExportToCalendar trip={trip} entries={entries} />
      </div>

      <h2 className="pt-6 pb-1 font-heading text-lg font-extrabold">
        {t('trips.days')}
      </h2>
      <ul>
        {datesBetween(trip.startsOn, trip.endsOn).map((date, index) => {
          const onDay = entries.filter((entry) => entry.startsOn === date)
          const cost = sumCosts(onDay)
          return (
            <li key={date} className="border-b-[1.5px] border-border">
              <Link
                to={`${tripPath}/days/${date}`}
                className="flex min-h-target items-center gap-3 rounded-lg px-1 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2 text-lg font-extrabold">
                    {t('trips.dayNumber', { number: index + 1 })}
                    {date === today && (
                      <span className="rounded-xs bg-primary px-2.5 text-sm text-primary-foreground">
                        {t('day.today')}
                      </span>
                    )}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {formatLongDate(date, language)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    {onDay.length > 0 && (
                      <span aria-hidden="true" className="flex gap-1">
                        {onDay.slice(0, 6).map((entry) => (
                          <span
                            key={entry.id}
                            className={cn(
                              'size-3.5 rounded-full border border-foreground/40',
                              kindTone[entry.kind ?? 'none'],
                            )}
                          />
                        ))}
                      </span>
                    )}
                    {onDay.length > 0
                      ? t('trips.activities', { count: onDay.length })
                      : t('trips.nothingYet')}
                  </span>
                  {cost !== null && (
                    <span className="text-base font-extrabold">
                      {formatMoney(cost, trip.currency, language)}
                    </span>
                  )}
                </span>
                <ChevronIcon className="size-6 shrink-0" />
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
