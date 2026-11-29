import type { Entry, EntryRange } from '@shared/entries.ts'
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import { getPractice } from '@/practice/practice-api'
import { usePracticeMode } from '@/practice/practice-context'

import { getEntry, getTrip, listChanges, listEntries, listTrips } from './api'

/**
 * Every calendar read's key, named once here since the offline plan persists
 * the cache under them, and a renamed key strands what it saved.
 */
export const calendarKeys = {
  all: ['calendar'] as const,
  trips: () => ['calendar', 'trips'] as const,
  trip: (id: string) => ['calendar', 'trip', id] as const,
  entries: (range: EntryRange) => ['calendar', 'entries', range] as const,
  entry: (id: string) => ['calendar', 'entry', id] as const,
  changes: (tripId: string) => ['calendar', 'changes', tripId] as const,
  rates: () => ['calendar', 'rates'] as const,
  practice: () => ['calendar', 'practice'] as const,
  practiceTrips: () => ['calendar', 'practice', 'trips'] as const,
  practiceEntries: (range: EntryRange) =>
    ['calendar', 'practice', 'entries', range] as const,
}

/** The account's practice trip with its entries, which practice reads share. */
export const practiceRead = {
  queryKey: calendarKeys.practice(),
  queryFn: getPractice,
}

/**
 * The shared trips, or the account's practice trip alone while practice is
 * on, under its own key so neither ever shows in place of the other.
 */
export function useTrips() {
  const client = useQueryClient()
  const practice = usePracticeMode()
  return useQuery({
    queryKey: practice ? calendarKeys.practiceTrips() : calendarKeys.trips(),
    queryFn: practice
      ? async () => [(await client.fetchQuery(practiceRead)).trip]
      : listTrips,
  })
}

/** One trip and its entries, idle while `id` is undefined. */
export function useTrip(id: string | undefined) {
  return useQuery({
    queryKey: calendarKeys.trip(id ?? ''),
    queryFn: () => getTrip(id ?? ''),
    enabled: id !== undefined,
  })
}

/**
 * The entries starting in a range, idle while `range` is undefined, read off
 * the practice trip alone while practice is on.
 */
export function useEntries(range: EntryRange | undefined) {
  const client = useQueryClient()
  const practice = usePracticeMode()
  const asked = range ?? { from: '', to: '' }
  return useQuery({
    queryKey: practice
      ? calendarKeys.practiceEntries(asked)
      : calendarKeys.entries(asked),
    queryFn: practice
      ? async () =>
          inRange((await client.fetchQuery(practiceRead)).entries, asked)
      : () => listEntries(asked),
    enabled: range !== undefined,
  })
}

function inRange(entries: Entry[], range: EntryRange) {
  return entries.filter(
    (entry) =>
      range.from <= entry.startsOn &&
      entry.startsOn <= range.to &&
      (range.tripId === undefined || entry.tripId === range.tripId),
  )
}

export function useEntry(id: string) {
  return useQuery({
    queryKey: calendarKeys.entry(id),
    queryFn: () => getEntry(id),
  })
}

/** A trip's history by pages, newest first, idle while `tripId` is undefined. */
export function useChanges(tripId: string | undefined) {
  return useInfiniteQuery({
    queryKey: calendarKeys.changes(tripId ?? ''),
    queryFn: ({ pageParam }) => listChanges(tripId ?? '', pageParam),
    // Null rather than undefined, which the saved plan reads back as null.
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextBefore,
    enabled: tripId !== undefined,
  })
}
