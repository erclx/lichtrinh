import { type Entry, firstFreeHour } from '@shared/entries.ts'

export interface Prefill {
  /** `HH:MM`, on any minute. */
  startTime: string
  minutes: number
}

/**
 * Where a new entry on a day starts and how long it runs. An asked start or
 * length, such as an hour picked on the calendar's grid, wins. Otherwise the
 * entry starts at the rule the assistant's tool reads too, so a hand add and an
 * assistant add agree, and runs for one hour.
 */
export function prefillFor(
  dayEntries: Entry[],
  ask: Partial<Prefill> = {},
): Prefill {
  return {
    startTime: ask.startTime ?? firstFreeHour(dayEntries),
    minutes: ask.minutes ?? 60,
  }
}
