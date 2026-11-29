import { localDate } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'
import { useQuery } from '@tanstack/react-query'
import { matchPath, useLocation } from 'react-router'

import { getEntry } from '@/calendar-data/api'
import { calendarKeys, useTrips } from '@/calendar-data/queries'
import { pickToday, tripOnDate } from '@/features/today/pick-today'
import { useNow } from '@/hooks/use-now'

/** The entry an entry's page or its edit form shows, else none. */
function entryOn(pathname: string): string | undefined {
  const entryId = matchPath('/entries/:entryId/*', pathname)?.params.entryId
  return entryId === 'new' ? undefined : entryId
}

/** The day Today was picked to through `?date=`, as Today reads it. */
function pickedDay(pathname: string, search: string): string | undefined {
  if (pathname !== '/') return undefined
  const asked = localDate.safeParse(new URLSearchParams(search).get('date'))
  return asked.success ? asked.data : undefined
}

/**
 * The trip the screen is about: the trip a trip page, its day, an entry, or
 * Today's picked day shows, else the one Today opens on, else none.
 */
export function tripInView(
  pathname: string,
  trips: Trip[],
  now: Date,
  { entryTripId, search = '' }: { entryTripId?: string; search?: string } = {},
): string | undefined {
  const onTrip = matchPath('/trips/:tripId/*', pathname)?.params.tripId
  if (onTrip !== undefined && onTrip !== 'new') return onTrip
  if (entryOn(pathname) !== undefined && entryTripId !== undefined) {
    return entryTripId
  }
  const day = pickedDay(pathname, search)
  const onDay = day === undefined ? null : tripOnDate(trips, day)
  if (onDay !== null) return onDay.id
  const pick = pickToday(trips, now)
  return pick.kind === 'none' ? undefined : pick.trip.id
}

/** The trip in view on the current page, reading an entry's from its page. */
export function useTripInView(): string | undefined {
  const { pathname, search } = useLocation()
  const trips = useTrips()
  const now = useNow()
  const entryId = entryOn(pathname)
  const entry = useQuery({
    queryKey: calendarKeys.entry(entryId ?? ''),
    queryFn: () => getEntry(entryId ?? ''),
    enabled: entryId !== undefined,
  })
  return tripInView(pathname, trips.data ?? [], now, {
    entryTripId: entryId === undefined ? undefined : entry.data?.tripId,
    search,
  })
}
