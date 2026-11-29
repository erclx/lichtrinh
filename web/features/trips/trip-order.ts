import { nowInZone } from '@shared/trip-time.ts'
import type { Trip } from '@shared/trips.ts'

import { daysUntil } from '@/lib/trip-days'

export type TripStatus =
  | { kind: 'under-way' }
  | { kind: 'coming'; inDays: number }
  | { kind: 'past' }

function statusOf(trip: Trip, at: Date): TripStatus {
  const today = nowInZone(at, trip.timeZone).date
  if (trip.endsOn < today) return { kind: 'past' }
  if (trip.startsOn > today) {
    return { kind: 'coming', inDays: daysUntil(today, trip.startsOn) }
  }
  return { kind: 'under-way' }
}

const rank = { 'under-way': 0, coming: 1, past: 2 } as const

/**
 * Each trip beside its status, under way first, then the soonest to come,
 * then the most recent past trip, as the Trips list and the sidebar show them.
 */
export function inListOrder(trips: Trip[], at: Date) {
  return trips
    .map((trip) => ({ trip, status: statusOf(trip, at) }))
    .sort((a, b) => {
      const byRank = rank[a.status.kind] - rank[b.status.kind]
      if (byRank !== 0) return byRank
      const byStart = a.trip.startsOn.localeCompare(b.trip.startsOn)
      return a.status.kind === 'past' ? -byStart : byStart
    })
}
