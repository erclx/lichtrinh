import type { Language } from '@shared/auth.ts'
import type { EntryFields, TripFields } from '@shared/changes.ts'
import { PRACTICE_TEXT } from '@shared/practice-text.ts'
import type { TripColor } from '@shared/trip-colors.ts'
import { nowInZone, shiftClock } from '@shared/trip-time.ts'

const ZONE = 'Asia/Ho_Chi_Minh'

export const PRACTICE_COLOR: TripColor = 'olive'

export interface PracticeTemplate {
  trip: TripFields
  entries: Omit<EntryFields, 'tripId'>[]
}

function dayFrom(date: string, days: number) {
  return shiftClock({ date, time: '00:00' }, days * 24 * 60).date
}

/**
 * A trip under way from yesterday to four days on, holding two plans today,
 * so every screen has something to show and the clock something to check.
 */
export function practiceTemplate(
  language: Language,
  at: Date,
): PracticeTemplate {
  const copy = PRACTICE_TEXT[language]
  const today = nowInZone(at, ZONE).date
  const onToday = { startsOn: today, endsOn: today, timeZone: ZONE }
  return {
    trip: {
      name: copy.trip,
      startsOn: dayFrom(today, -1),
      endsOn: dayFrom(today, 4),
      timeZone: ZONE,
      currency: 'VND',
      homeCurrency: 'VND',
    },
    entries: [
      {
        ...onToday,
        title: copy.walk,
        notes: null,
        kind: 'sights',
        startTime: '09:00',
        endTime: '11:00',
        costMinor: null,
        done: null,
      },
      {
        ...onToday,
        title: copy.lunch,
        notes: null,
        kind: 'food',
        startTime: '12:00',
        endTime: '13:00',
        costMinor: 100000,
        done: null,
      },
    ],
  }
}
