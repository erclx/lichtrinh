import type { Entry } from '@shared/entries.ts'
import type { Trip } from '@shared/trips.ts'

const minutesPerDay = 24 * 60
/** The step a grid gesture snaps to. */
export const slotMinutes = 15

/** How tall an hour draws and the least any entry draws, in px. */
export interface HourScale {
  hourPx: number
  minPx: number
}

/** One entry's block on one day's grid. */
export interface HourBlock {
  entry: Entry
  /** Minutes from the day's midnight, 0 for a tail. */
  startMinute: number
  /** Minutes from the day's midnight, cut at 1440 for an entry past it. */
  endMinute: number
  /** Whether the block is the part of an entry that started the day before. */
  isTail: boolean
  top: number
  height: number
  /** The block's column among the blocks it overlaps, from 0. */
  column: number
  /** How many columns its overlapping blocks share. */
  columns: number
}

function minuteOf(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

/** `HH:MM` for a minute of the day. */
export function clockOf(minute: number): string {
  const hours = Math.floor(minute / 60)
  return `${String(hours).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

/**
 * The add form for `trip` on `date`, starting at a minute of the day, which
 * the day and week grids both open from a press.
 */
export function addHref(
  trip: Trip,
  date: string,
  start: number,
  minutes: number,
): string {
  return `/entries/new?${new URLSearchParams({
    trip: trip.id,
    date,
    start: clockOf(start),
    minutes: String(minutes),
  })}`
}

// The part of an entry drawn on `date`, read on the entry's own wall clock, so
// an entry past midnight draws to 24:00 on its day and from 00:00 on the next.
function spanOn(entry: Entry, date: string) {
  if (entry.startsOn === date) {
    const startMinute = minuteOf(entry.startTime)
    const endMinute =
      entry.endsOn > date ? minutesPerDay : minuteOf(entry.endTime)
    return { startMinute, endMinute, isTail: false }
  }
  if (entry.startsOn < date && entry.endsOn === date) {
    const endMinute = minuteOf(entry.endTime)
    return endMinute > 0 ? { startMinute: 0, endMinute, isTail: true } : null
  }
  return null
}

/**
 * The blocks `entries` draw on `date`, in start order, each at least `minPx`
 * tall. Blocks overlapping as drawn share the width in columns, so an entry
 * starting inside a short one's floor stays beside it rather than under it.
 */
export function layoutDay(
  entries: Entry[],
  date: string,
  { hourPx, minPx }: HourScale,
): HourBlock[] {
  const blocks = entries
    .flatMap((entry) => {
      const span = spanOn(entry, date)
      if (span === null) return []
      const top = (span.startMinute / 60) * hourPx
      const length = ((span.endMinute - span.startMinute) / 60) * hourPx
      return [
        { entry, ...span, top, height: Math.max(length, minPx), column: 0 },
      ]
    })
    .sort(
      (a, b) =>
        a.top - b.top ||
        b.height - a.height ||
        a.entry.id.localeCompare(b.entry.id),
    )

  const placed: HourBlock[] = []
  let cluster: (typeof blocks)[number][] = []
  let columnEnds: number[] = []
  let clusterEnd = -1

  function closeCluster() {
    for (const block of cluster) {
      placed.push({ ...block, columns: columnEnds.length })
    }
    cluster = []
    columnEnds = []
  }

  for (const block of blocks) {
    if (block.top >= clusterEnd) closeCluster()
    const free = columnEnds.findIndex((end) => end <= block.top)
    const column = free === -1 ? columnEnds.length : free
    columnEnds[column] = block.top + block.height
    cluster.push({ ...block, column })
    clusterEnd = Math.max(clusterEnd, block.top + block.height)
  }
  closeCluster()
  return placed
}

/**
 * The minute a grid of `blocks` opens on, the earliest start among them, or
 * `fallback` for none. A tail from the day before starts at 00:00 on every
 * day it reaches, so it never sets the opening.
 */
export function openingMinute(blocks: HourBlock[], fallback: number): number {
  const starts = blocks
    .filter(({ isTail }) => !isTail)
    .map(({ startMinute }) => startMinute)
  return starts.length > 0 ? Math.min(...starts) : fallback
}

/** The hours of the day no block's own times touch, from 0 to 23. */
export function freeHours(blocks: HourBlock[]): number[] {
  return Array.from({ length: 24 }, (_, hour) => hour).filter((hour) =>
    blocks.every(({ startMinute, endMinute }) => {
      // A block of no length still holds the minute it starts on.
      const end = Math.max(endMinute, startMinute + 1)
      return end <= hour * 60 || startMinute >= (hour + 1) * 60
    }),
  )
}

/** The quarter hour a pointer `offsetPx` below midnight falls in, 00:00 to 23:45. */
export function snapMinute(offsetPx: number, hourPx: number): number {
  const minute = (offsetPx / hourPx) * 60
  const snapped = Math.floor(minute / slotMinutes) * slotMinutes
  return Math.min(Math.max(snapped, 0), minutesPerDay - slotMinutes)
}
