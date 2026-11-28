const minutesPerDay = 24 * 60

function clock(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** Every half hour of the day as `HH:MM`, the quick choices behind an entry's Starts. */
export const startTimes: readonly string[] = Array.from(
  { length: minutesPerDay / 30 },
  (_, slot) => clock(slot * 30),
)

/** The quick lengths in minutes behind an entry's How long chips. */
export const lengths = [30, 60, 120, 180] as const

/** The step the minute wheel and the minute stepper move by. */
export const minuteStep = 5

/** The shortest length the steppers reach, since an entry cannot end as it starts. */
const shortestLength = minuteStep

/** The longest hour the hour stepper reaches by itself. */
const longestHour = 23

/** The hours of the day, 0 to 23, behind the start's hour wheel. */
export const wheelHours: readonly number[] = Array.from(
  { length: 24 },
  (_, hour) => hour,
)

/**
 * The minutes behind the start's minute wheel, in 5-minute steps. A start's
 * own minute joins them in order when it is off the step, since the assistant
 * can set any minute and an edit must not drop it.
 */
export function wheelMinutes(current?: number): number[] {
  const steps = Array.from(
    { length: 60 / minuteStep },
    (_, slot) => slot * minuteStep,
  )
  if (current === undefined || steps.includes(current)) return steps
  return [...steps, current].sort((a, b) => a - b)
}

export interface EntryEnd {
  /** The clock time it ends as `HH:MM`. */
  time: string
  /** How many days after its start date it ends, 1 when it runs past midnight. */
  daysLater: number
}

/** Where an entry starting at `start` (`HH:MM`) ends after `minutes`. */
export function endFor(start: string, minutes: number): EntryEnd {
  const [hours, mins] = start.split(':').map(Number)
  const total = hours * 60 + mins + minutes
  return {
    time: clock(total % minutesPerDay),
    daysLater: Math.floor(total / minutesPerDay),
  }
}

/**
 * The How long choices, in minutes. An entry's own length joins them in order
 * when it is none of the quick ones, since the assistant can set any length
 * and an edit must not drop it.
 */
export function lengthOptions(current?: number): number[] {
  const options: number[] = [...lengths]
  if (current === undefined || options.includes(current)) return options
  return [...options, current].sort((a, b) => a - b)
}

/**
 * The length one stepper press makes from `minutes`, or undefined when the
 * press would pass a bound. Hours run 0 to 23 and minutes 0 to 55 in 5-minute
 * steps, an off-step minute landing on the step beside it, and no press takes
 * the total under the shortest length.
 */
export function stepLength(
  minutes: number,
  part: 'hours' | 'minutes',
  direction: 1 | -1,
): number | undefined {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  let next: number
  if (part === 'hours') {
    if (direction === 1 && hours >= longestHour) return undefined
    next = minutes + direction * 60
  } else {
    const landed =
      direction === 1
        ? Math.floor(rest / minuteStep) * minuteStep + minuteStep
        : Math.ceil(rest / minuteStep) * minuteStep - minuteStep
    if (landed < 0 || landed >= 60) return undefined
    next = hours * 60 + landed
  }
  return next < shortestLength ? undefined : next
}
