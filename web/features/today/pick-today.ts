import { nowInZone } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'

export type TodayPick =
  | { kind: 'under-way'; trip: Trip; date: string }
  | { kind: 'next'; trip: Trip }
  | { kind: 'none' }

/**
 * What Today opens on at `at`: the trip under way on its own zone's date,
 * else the soonest trip still to come, else nothing. Each trip's date is read
 * in its zone, since the trip's day can differ from the device's.
 */
export function pickToday(trips: Trip[], at: Date): TodayPick {
  const dated = trips.map((trip) => ({
    trip,
    today: nowInZone(at, trip.timeZone).date,
  }))
  const underWay = dated
    .filter(({ trip, today }) => trip.startsOn <= today && today <= trip.endsOn)
    .sort((a, b) => a.trip.startsOn.localeCompare(b.trip.startsOn))[0]
  if (underWay !== undefined) {
    return { kind: 'under-way', trip: underWay.trip, date: underWay.today }
  }
  const next = dated
    .filter(({ trip, today }) => trip.startsOn > today)
    .sort((a, b) => a.trip.startsOn.localeCompare(b.trip.startsOn))[0]
  return next === undefined
    ? { kind: 'none' }
    : { kind: 'next', trip: next.trip }
}

/**
 * The trip covering `date`, or null outside every trip. A date where one trip
 * ends and the next starts takes the trip starting on it, as the calendar's
 * day grid adds to.
 */
export function tripOnDate(trips: Trip[], date: string): Trip | null {
  const covering = trips
    .filter((trip) => trip.startsOn <= date && date <= trip.endsOn)
    .sort(
      (a, b) =>
        a.startsOn.localeCompare(b.startsOn) || a.id.localeCompare(b.id),
    )
  return covering.at(-1) ?? null
}

/** The device's own date, for a page showing no trip's clock. */
export function deviceToday(at: Date): string {
  return nowInZone(at, Intl.DateTimeFormat().resolvedOptions().timeZone).date
}
