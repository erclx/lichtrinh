import { type Entry, firstFreeHour } from '@shared/entries.ts'

export interface Prefill {
  /** `HH:MM`, on any minute. */
  startTime: string
  minutes: number
}

/**
 * Where a new entry starts and how long it runs. An asked start or length wins,
 * and otherwise it starts at the assistant tool's own rule for an hour, so a
 * hand add and an assistant add agree.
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
