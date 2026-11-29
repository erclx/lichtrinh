import type { Entry } from '@shared/entries.ts'
import type { Trip } from '@shared/trips.ts'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { useEntries, useTrips } from '@/calendar-data/queries'
import { LoadFailed } from '@/components/load-failed'
import { NoTrips } from '@/components/no-trips'
import { RefreshFailed } from '@/components/refresh-failed'
import { buttonVariants } from '@/components/ui/button'
import { ViewSwitch } from '@/components/view-switch'
import { inListOrder } from '@/features/trips/trip-order'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useNow } from '@/hooks/use-now'
import { formatDateSpan, formatMoney } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { useDeviceChoice } from '@/lib/device-choice'
import { daysIn } from '@/lib/trip-days'
import { cn } from '@/lib/utils'
import { usePracticeMode } from '@/practice/practice-context'
import { GridIcon, ListIcon, PlusIcon } from '@/shell/icons'
import { PageHeader } from '@/shell/page-header'

const layouts = ['grid', 'list'] as const

function spanOf(trips: Trip[]) {
  const [first, ...rest] = trips
  if (first === undefined) return undefined
  return rest.reduce(
    (span, trip) => ({
      from: trip.startsOn < span.from ? trip.startsOn : span.from,
      to: trip.endsOn > span.to ? trip.endsOn : span.to,
    }),
    { from: first.startsOn, to: first.endsOn },
  )
}

function totalsByTrip(entries: Entry[]) {
  const totals = new Map<string, number>()
  for (const entry of entries) {
    if (entry.costMinor === null) continue
    totals.set(entry.tripId, (totals.get(entry.tripId) ?? 0) + entry.costMinor)
  }
  return totals
}

export function TripList() {
  const { t } = useTranslation()
  const practice = usePracticeMode()
  const language = useLanguage()
  const now = useNow()
  const trips = useTrips()
  // One range read across every trip gives each card its total.
  const entries = useEntries(spanOf(trips.data ?? []))
  const totals = totalsByTrip(entries.data ?? [])
  // A phone opens on the list and a wider screen on the grid, until picked.
  const wide = useMediaQuery('(min-width: 480px)')
  const [layout, chooseLayout] = useDeviceChoice(
    'trips-layout',
    layouts,
    wide ? 'grid' : 'list',
  )

  return (
    <>
      <PageHeader
        title={t('nav.trips')}
        action={
          <>
            {trips.data !== undefined && trips.data.length > 0 && (
              <ViewSwitch
                label={t('trips.layout')}
                options={[
                  { value: 'grid', label: t('trips.grid'), icon: GridIcon },
                  { value: 'list', label: t('trips.list'), icon: ListIcon },
                ]}
                value={layout}
                onChange={chooseLayout}
              />
            )}
            {/* A phone keeps the round plus, and a wider screen names it.
                Practice holds one trip, so a new one would be a real trip. */}
            {!practice && (
              <Link
                to="/trips/new"
                className={cn(
                  buttonVariants(),
                  'max-[479px]:w-target max-[479px]:rounded-full max-[479px]:px-0',
                )}
              >
                <PlusIcon />
                <span className="max-[479px]:sr-only">
                  {t('trips.newTrip')}
                </span>
              </Link>
            )}
          </>
        }
      />

      {trips.isPending && (
        <p role="status" className="text-base text-muted-foreground">
          {t('trips.loading')}
        </p>
      )}

      <RefreshFailed show={trips.isError && trips.data !== undefined} />

      {trips.isError && trips.data === undefined && (
        <LoadFailed
          message={t('trips.loadFailed')}
          error={trips.error}
          onRetry={() => void trips.refetch()}
        />
      )}

      {trips.data?.length === 0 && (
        <NoTrips title={t('trips.emptyTitle')} body={t('trips.emptyBody')} />
      )}

      {trips.data !== undefined && trips.data.length > 0 && (
        <>
          <ul
            aria-label={t('nav.trips')}
            data-layout={layout}
            className={cn(
              layout === 'grid'
                ? // The column decides the count, three across the 1200px
                  // grid width and two beside the chat dock or on a tablet.
                  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4'
                : 'flex flex-col gap-3',
            )}
          >
            {inListOrder(trips.data, now).map(({ trip, status }) => {
              const total = totals.get(trip.id)
              return (
                <li key={trip.id}>
                  <Link
                    to={`/trips/${encodeURIComponent(trip.id)}`}
                    className="flex h-full min-w-0 flex-col gap-2 rounded-xl border-[1.5px] border-border bg-card p-4 text-card-foreground min-[480px]:p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [@media(hover:hover)]:hover:border-foreground"
                  >
                    <span className="text-lg font-extrabold break-words">
                      {trip.name}
                    </span>
                    <span className="text-base text-muted-foreground">
                      {t('trips.span', {
                        dates: formatDateSpan(
                          trip.startsOn,
                          trip.endsOn,
                          language,
                        ),
                        days: t('controls.dayCount', {
                          count: daysIn(trip.startsOn, trip.endsOn),
                        }),
                      })}
                    </span>
                    {/* Pinned to the foot, so cards sharing a row end on one line. */}
                    <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="rounded-xs bg-muted px-3 py-0.5 text-sm font-extrabold">
                        {status.kind === 'under-way'
                          ? t('trips.underWay')
                          : status.kind === 'coming'
                            ? t('trips.inDays', { count: status.inDays })
                            : t('trips.past')}
                      </span>
                      {total !== undefined && (
                        <span className="text-base font-extrabold">
                          {formatMoney(total, trip.currency, language)}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
