import { anEntry } from '@/test/calendar'

import { freeHours, layoutDay, openingMinute, snapMinute } from './hour-layout'

const scale = { hourPx: 64, minPx: 48 }

describe('layoutDay', () => {
  it('places an entry by its start and length', () => {
    const entry = anEntry({ startTime: '09:00', endTime: '10:30' })

    expect(layoutDay([entry], '2031-05-15', scale)).toEqual([
      expect.objectContaining({
        entry,
        startMinute: 540,
        endMinute: 630,
        top: 576,
        height: 96,
        column: 0,
        columns: 1,
      }),
    ])
  })

  it('draws a 30-minute entry at the 48px floor', () => {
    const entry = anEntry({ startTime: '09:00', endTime: '09:30' })

    expect(layoutDay([entry], '2031-05-15', scale)[0].height).toBe(48)
  })

  it('sets two overlapping entries side by side', () => {
    const walk = anEntry({ id: 'walk', startTime: '09:00', endTime: '11:00' })
    const tea = anEntry({ id: 'tea', startTime: '10:00', endTime: '10:30' })

    const blocks = layoutDay([walk, tea], '2031-05-15', scale)

    expect(blocks.map(({ column, columns }) => [column, columns])).toEqual([
      [0, 2],
      [1, 2],
    ])
  })

  it('sets an entry inside a short one’s floor beside it, so both stay tappable', () => {
    const coffee = anEntry({ id: 'a', startTime: '09:00', endTime: '09:15' })
    const bus = anEntry({ id: 'b', startTime: '09:30', endTime: '10:00' })

    const blocks = layoutDay([coffee, bus], '2031-05-15', scale)

    expect(blocks.map(({ column, columns }) => [column, columns])).toEqual([
      [0, 2],
      [1, 2],
    ])
  })

  it('keeps entries that only touch in one column', () => {
    const one = anEntry({ id: 'a', startTime: '09:00', endTime: '10:00' })
    const two = anEntry({ id: 'b', startTime: '10:00', endTime: '11:00' })

    const blocks = layoutDay([one, two], '2031-05-15', scale)

    expect(blocks.map(({ columns }) => columns)).toEqual([1, 1])
  })

  it('cuts an entry past midnight at 24:00 on its own day', () => {
    const late = anEntry({
      startTime: '22:00',
      endsOn: '2031-05-16',
      endTime: '01:00',
    })

    expect(layoutDay([late], '2031-05-15', scale)[0]).toEqual(
      expect.objectContaining({ startMinute: 1320, endMinute: 1440 }),
    )
  })

  it('draws the tail of an entry past midnight from 00:00 on the next day', () => {
    const late = anEntry({
      startTime: '22:00',
      endsOn: '2031-05-16',
      endTime: '01:00',
    })

    expect(layoutDay([late], '2031-05-16', scale)[0]).toEqual(
      expect.objectContaining({ startMinute: 0, endMinute: 60, top: 0 }),
    )
  })

  it('draws nothing for an entry ending at midnight on the next day', () => {
    const late = anEntry({
      startTime: '22:00',
      endsOn: '2031-05-16',
      endTime: '00:00',
    })

    expect(layoutDay([late], '2031-05-16', scale)).toEqual([])
  })

  it('draws an empty day as no blocks', () => {
    expect(layoutDay([], '2031-05-15', scale)).toEqual([])
  })
})

describe('freeHours', () => {
  it('offers every hour of an empty day', () => {
    expect(freeHours([])).toHaveLength(24)
  })

  it('leaves out each hour an entry touches', () => {
    const blocks = layoutDay(
      [anEntry({ startTime: '09:30', endTime: '11:00' })],
      '2031-05-15',
      scale,
    )

    const free = freeHours(blocks)

    expect(free).toContain(8)
    expect(free).not.toContain(9)
    expect(free).not.toContain(10)
    expect(free).toContain(11)
  })
})

describe('openingMinute', () => {
  const overnight = anEntry({
    id: 'entry-overnight',
    startsOn: '2031-05-14',
    startTime: '22:00',
    endsOn: '2031-05-15',
    endTime: '01:00',
  })

  it('opens on the earliest start of the day', () => {
    const blocks = layoutDay(
      [
        anEntry({ id: 'entry-late', startTime: '15:00', endTime: '16:00' }),
        anEntry({ startTime: '08:30', endTime: '09:00' }),
      ],
      '2031-05-15',
      scale,
    )

    expect(openingMinute(blocks, 540)).toBe(510)
  })

  it('skips a tail from the day before', () => {
    const blocks = layoutDay(
      [overnight, anEntry({ startTime: '10:00', endTime: '11:00' })],
      '2031-05-15',
      scale,
    )

    expect(openingMinute(blocks, 540)).toBe(600)
  })

  it('opens on an entry starting at midnight on its own day', () => {
    const blocks = layoutDay(
      [
        overnight,
        anEntry({ startTime: '00:00', endTime: '00:30' }),
        anEntry({ id: 'entry-late', startTime: '10:00', endTime: '11:00' }),
      ],
      '2031-05-15',
      scale,
    )

    expect(openingMinute(blocks, 540)).toBe(0)
  })

  it('falls back when only a tail draws', () => {
    const blocks = layoutDay([overnight], '2031-05-15', scale)

    expect(openingMinute(blocks, 540)).toBe(540)
  })
})

describe('snapMinute', () => {
  it('snaps a pointer offset down to the quarter hour', () => {
    expect(snapMinute(64 * 9 + 30, 64)).toBe(540 + 15)
  })

  it('stops at 23:45 below the last slot', () => {
    expect(snapMinute(64 * 24 + 10, 64)).toBe(1425)
  })

  it('stops at 00:00 above the grid', () => {
    expect(snapMinute(-20, 64)).toBe(0)
  })
})
