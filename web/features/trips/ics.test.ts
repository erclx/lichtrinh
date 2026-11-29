import { calendarFileName, tripCalendar } from '@/features/trips/ics'
import { anEntry, aTrip } from '@/test/calendar'

const HOST = 'lichtrinh.example'
const STAMPED_AT = new Date('2031-05-12T08:30:00.000Z')

function linesOf(calendar: string) {
  return calendar.replace(/\r\n$/, '').split('\r\n')
}

// Joins each folded continuation back onto the line it came from.
function unfolded(calendar: string) {
  return linesOf(calendar.replace(/\r\n /g, ''))
}

function build(entries = [anEntry()]) {
  return tripCalendar({
    trip: aTrip(),
    entries,
    host: HOST,
    stampedAt: STAMPED_AT,
  })
}

describe('tripCalendar', () => {
  it('wraps one event per entry in a calendar named for the trip', () => {
    const calendar = build([
      anEntry({ id: 'entry-market' }),
      anEntry({ id: 'entry-boat' }),
    ])

    const lines = unfolded(calendar)
    expect(lines[0]).toBe('BEGIN:VCALENDAR')
    expect(lines.at(-1)).toBe('END:VCALENDAR')
    expect(lines).toContain('VERSION:2.0')
    expect(lines).toContain('X-WR-CALNAME:Trip to Sông Mây')
    expect(lines.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(2)
    expect(lines.filter((line) => line === 'END:VEVENT')).toHaveLength(2)
  })

  it('ends every line with CRLF and leaves no bare line feed', () => {
    const calendar = build([anEntry({ notes: 'Bring cash\nand a hat' })])

    expect(calendar.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(calendar.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  })

  it('writes an empty calendar for a trip with no entries', () => {
    const lines = unfolded(build([]))

    expect(lines).not.toContain('BEGIN:VEVENT')
    expect(lines.at(-1)).toBe('END:VCALENDAR')
  })

  it('writes the start and end on the wall clock of the entry zone', () => {
    const lines = unfolded(build())

    expect(lines).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20310515T090000')
    expect(lines).toContain('DTEND;TZID=Asia/Ho_Chi_Minh:20310515T100000')
  })

  it('ends an entry crossing midnight on the next day', () => {
    const lines = unfolded(
      build([
        anEntry({
          startsOn: '2031-05-15',
          startTime: '22:30',
          endsOn: '2031-05-16',
          endTime: '01:15',
        }),
      ]),
    )

    expect(lines).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20310515T223000')
    expect(lines).toContain('DTEND;TZID=Asia/Ho_Chi_Minh:20310516T011500')
  })

  it('keeps the local time across a daylight saving change', () => {
    const lines = unfolded(
      build([
        anEntry({
          timeZone: 'Europe/Paris',
          startsOn: '2031-03-30',
          startTime: '10:00',
          endsOn: '2031-03-30',
          endTime: '11:00',
        }),
      ]),
    )

    expect(lines).toContain('DTSTART;TZID=Europe/Paris:20310330T100000')
    expect(lines).toContain('DTEND;TZID=Europe/Paris:20310330T110000')
  })

  it('stamps each event in UTC', () => {
    expect(unfolded(build())).toContain('DTSTAMP:20310512T083000Z')
  })

  it('escapes commas, semicolons, and backslashes in the title', () => {
    const lines = unfolded(build([anEntry({ title: 'Phở, bún; cơm \\ chè' })]))

    expect(lines).toContain('SUMMARY:Phở\\, bún\\; cơm \\\\ chè')
  })

  it('writes line breaks in the notes as escaped newlines', () => {
    const lines = unfolded(
      build([anEntry({ notes: 'Gate 3\r\nBring cash\nand a hat' })]),
    )

    expect(lines).toContain('DESCRIPTION:Gate 3\\nBring cash\\nand a hat')
  })

  it('leaves the description out of an entry with no notes', () => {
    const lines = unfolded(build([anEntry({ notes: null })]))

    expect(lines.some((line) => line.startsWith('DESCRIPTION'))).toBe(false)
  })

  it('folds a long line at 75 octets without splitting a character', () => {
    const title = 'Đi chợ hoa ở bến sông, mua bánh, ngắm thuyền '.repeat(4)
    const calendar = build([anEntry({ title })])

    const encoder = new TextEncoder()
    const decoder = new TextDecoder('utf-8', { fatal: true })
    const physical = linesOf(calendar)
    expect(physical.some((line) => line.startsWith(' '))).toBe(true)
    for (const line of physical) {
      const octets = encoder.encode(line)
      expect(octets.length).toBeLessThanOrEqual(75)
      expect(() => decoder.decode(octets)).not.toThrow()
    }
    expect(unfolded(calendar)).toContain(
      `SUMMARY:${title.replace(/,/g, '\\,')}`,
    )
  })

  it('gives each event the entry id at the host, the same on every export', () => {
    const first = unfolded(build())
    const later = unfolded(
      tripCalendar({
        trip: aTrip(),
        entries: [anEntry({ title: 'Renamed market' })],
        host: HOST,
        stampedAt: new Date('2031-06-01T00:00:00.000Z'),
      }),
    )

    expect(first).toContain('UID:entry-market@lichtrinh.example')
    expect(later).toContain('UID:entry-market@lichtrinh.example')
  })

  it('counts the sequence up from the entry version', () => {
    const lines = unfolded(build([anEntry({ version: 3 })]))

    expect(lines).toContain('SEQUENCE:2')
  })
})

describe('calendarFileName', () => {
  it('keeps Vietnamese letters in the trip name', () => {
    expect(calendarFileName('Chuyến đi Sông Mây')).toBe(
      'Chuyến đi Sông Mây.ics',
    )
  })

  it('replaces characters a file system refuses', () => {
    expect(calendarFileName('Hè: Đảo/Lam? "2031"')).toBe(
      'Hè- Đảo-Lam- -2031-.ics',
    )
  })

  it('falls back to the app name when nothing usable is left', () => {
    expect(calendarFileName(' ... ')).toBe('lichtrinh.ics')
  })
})
