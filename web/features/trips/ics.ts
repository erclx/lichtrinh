import type { Entry } from '@shared/entries.ts'
import type { Trip } from '@shared/trips.ts'

/** What one trip's calendar file is built from. */
export interface TripCalendarInput {
  trip: Trip
  entries: Entry[]
  /** The app's host, which scopes each event's `UID` to this app. */
  host: string
  /** When the file was made, written as each event's `DTSTAMP`. */
  stampedAt: Date
}

const LINE_OCTETS = 75
const encoder = new TextEncoder()

// RFC 5545 3.3.11: a backslash, a semicolon, a comma, and a line break are
// the characters TEXT escapes.
function escapeText(text: string) {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

// RFC 5545 3.1: a line longer than 75 octets continues on the next line after
// one space, broken between characters so no UTF-8 sequence splits.
function fold(line: string) {
  const lines: string[] = []
  let current = ''
  let octets = 0
  for (const character of line) {
    const size = encoder.encode(character).length
    if (octets + size > LINE_OCTETS) {
      lines.push(current)
      current = ' '
      octets = 1
    }
    current += character
    octets += size
  }
  lines.push(current)
  return lines.join('\r\n')
}

/** A trip date and clock time as a floating `DATE-TIME`, `20310515T090000`. */
function localDateTime(date: string, time: string) {
  return `${date.replace(/-/g, '')}T${time.replace(':', '')}00`
}

function utcDateTime(instant: Date) {
  return `${instant.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`
}

function eventLines(entry: Entry, host: string, stamp: string) {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${entry.id}@${host}`,
    `DTSTAMP:${stamp}`,
    `SEQUENCE:${entry.version - 1}`,
    `DTSTART;TZID=${entry.timeZone}:${localDateTime(entry.startsOn, entry.startTime)}`,
    `DTEND;TZID=${entry.timeZone}:${localDateTime(entry.endsOn, entry.endTime)}`,
    `SUMMARY:${escapeText(entry.title)}`,
  ]
  if (entry.notes !== null) {
    lines.push(`DESCRIPTION:${escapeText(entry.notes)}`)
  }
  lines.push('END:VEVENT')
  return lines
}

/**
 * One trip as an RFC 5545 calendar, an event per entry on the wall clock of
 * its own zone. Each `TZID` names the IANA zone with no `VTIMEZONE`, which
 * Apple and Google Calendar both resolve. The `UID` is the entry id, so a
 * calendar that honors it updates an event on a second import.
 */
export function tripCalendar({
  trip,
  entries,
  host,
  stampedAt,
}: TripCalendarInput): string {
  const stamp = utcDateTime(stampedAt)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lichtrinh//Trip export//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(trip.name)}`,
    ...entries.flatMap((entry) => eventLines(entry, host, stamp)),
    'END:VCALENDAR',
  ]
  return `${lines.map(fold).join('\r\n')}\r\n`
}

// Refused by Windows or macOS in a file name, along with control characters.
const UNSAFE_IN_FILE_NAME = /[\\/:*?"<>|\p{Cc}]/gu

/** The trip's name as a `.ics` file name, keeping its Vietnamese letters. */
export function calendarFileName(tripName: string) {
  const base = tripName
    .normalize('NFC')
    .replace(UNSAFE_IN_FILE_NAME, '-')
    .replace(/^[\s.]+|[\s.]+$/g, '')
  return `${base === '' ? 'lichtrinh' : base}.ics`
}
