import type { Trip } from '@shared/trips.ts'
import { matchPath, useLocation } from 'react-router'

import { useTrips } from '@/calendar-data/queries'
import { pickToday } from '@/features/today/pick-today'
import { useNow } from '@/hooks/use-now'

/**
 * The trip the screen is about, which the assistant opens on: the trip a
 * trip page or its day shows, else the one Today opens on, else none.
 */
export function tripInView(
  pathname: string,
  trips: Trip[],
  now: Date,
): string | undefined {
  const onTrip = matchPath('/trips/:tripId/*', pathname)?.params.tripId
  if (onTrip !== undefined && onTrip !== 'new') return onTrip
  const pick = pickToday(trips, now)
  return pick.kind === 'none' ? undefined : pick.trip.id
}

/** The trip in view on the current page, per `tripInView`. */
export function useTripInView(): string | undefined {
  const { pathname } = useLocation()
  const trips = useTrips()
  const now = useNow()
  return tripInView(pathname, trips.data ?? [], now)
}
