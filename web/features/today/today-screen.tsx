import { localDate, nowInZone } from '@shared/trip-time.ts'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { useTrip, useTrips } from '@/calendar-data/queries'
import { LoadFailed } from '@/components/load-failed'
import { NoTrips } from '@/components/no-trips'
import { buttonVariants } from '@/components/ui/button'
import { DayView } from '@/features/day/day-view'
import { pickToday, tripOnDate } from '@/features/today/pick-today'
import { useNow } from '@/hooks/use-now'
import { formatDateSpan } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { daysIn, daysUntil, deviceToday } from '@/lib/trip-days'
import { cn } from '@/lib/utils'
import { TryPracticeButton, TutorialCard } from '@/practice/tutorial'
import { useOpenTutorialFirst } from '@/practice/use-tutorial'
import { PageHeader } from '@/shell/page-header'
import { PhoneAccount } from '@/shell/profile-menu'

/**
 * The home screen: the day under way in its trip's own zone, else the next
 * trip's card, else the empty calendar, offering the tutorial on a card. A
 * strip pick opens that day here as `/?date=<date>`, keeping Today lit.
 */
export function TodayScreen() {
  const { t } = useTranslation()
  const language = useLanguage()
  const now = useNow()
  const trips = useTrips()
  const [search] = useSearchParams()
  const pick = trips.data === undefined ? null : pickToday(trips.data, now)
  const underWay = pick?.kind === 'under-way' ? pick : null
  const home = underWay?.date ?? deviceToday(now)
  // A strip pick holds its day in the address, so a reload keeps it.
  const asked = localDate.safeParse(search.get('date'))
  const date = asked.success ? asked.data : (underWay?.date ?? null)
  let shownTrip = underWay?.trip ?? null
  if (asked.success && trips.data !== undefined) {
    shownTrip = tripOnDate(trips.data, asked.data)
  }
  const day = useTrip(shownTrip?.id)
  useOpenTutorialFirst(trips.data?.length === 0)

  if (
    (trips.isError && trips.data === undefined) ||
    (day.isError && day.data === undefined)
  ) {
    return (
      <>
        <PageHeader title={t('nav.today')} action={<PhoneAccount />} />
        <LoadFailed
          message={t('day.loadFailed')}
          error={trips.error ?? day.error}
          onRetry={() => {
            void trips.refetch()
            if (day.isError) void day.refetch()
          }}
        />
      </>
    )
  }

  if (pick === null || (shownTrip !== null && day.data === undefined)) {
    return (
      <>
        <PageHeader title={t('nav.today')} action={<PhoneAccount />} />
        <p role="status" className="text-base text-muted-foreground">
          {t('shell.loading')}
        </p>
      </>
    )
  }

  if (date !== null) {
    const allTrips = trips.data ?? []
    return (
      <DayView
        trip={shownTrip === null ? null : (day.data?.trip ?? null)}
        entries={shownTrip === null ? [] : (day.data?.entries ?? [])}
        date={date}
        today={home}
        inTrip={(other) => tripOnDate(allTrips, other) !== null}
        dayHref={(other) =>
          other === home && underWay !== null ? '/' : `/?date=${other}`
        }
        isHome
        account={<PhoneAccount />}
        stale={trips.isError || day.isError}
        notice={<TutorialCard />}
      />
    )
  }

  if (pick.kind === 'next') {
    const { trip } = pick
    const today = nowInZone(now, trip.timeZone).date
    return (
      <>
        <PageHeader title={t('nav.today')} action={<PhoneAccount />} />
        <TutorialCard />
        <section className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-border bg-card p-5 text-card-foreground">
          <p className="text-sm font-extrabold text-muted-foreground">
            {t('today.nextTrip')} ·{' '}
            {t('trips.inDays', { count: daysUntil(today, trip.startsOn) })}
          </p>
          <h2 className="font-heading text-xl font-extrabold break-words">
            {trip.name}
          </h2>
          <p className="text-base text-muted-foreground">
            {t('trips.span', {
              dates: formatDateSpan(trip.startsOn, trip.endsOn, language),
              days: t('controls.dayCount', {
                count: daysIn(trip.startsOn, trip.endsOn),
              }),
            })}
          </p>
          <Link
            to={`/trips/${encodeURIComponent(trip.id)}`}
            className={cn(buttonVariants(), 'mt-2 w-full')}
          >
            {t('today.openTrip')}
          </Link>
        </section>
      </>
    )
  }

  return (
    <>
      <PageHeader title={t('nav.today')} action={<PhoneAccount />} />
      {trips.data?.length === 0 ? (
        <NoTrips
          title={t('trips.emptyTitle')}
          body={t('trips.emptyBody')}
          action={<TryPracticeButton />}
        />
      ) : (
        <>
          <TutorialCard />
          <NoTrips title={t('today.noneTitle')} body={t('today.noneBody')} />
        </>
      )}
    </>
  )
}
