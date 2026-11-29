import '@/i18n/setup'

import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'

import { DayGrid } from './day-grid'

const river = aTrip()
const market = anEntry({ startTime: '09:00', endTime: '10:00' })
// 12:00 in Vietnam time on the trip's third day.
const middayOnTheFifteenth = new Date('2031-05-15T05:00:00Z')

function renderGrid(date: string, entries = [market], trips = [river]) {
  render(
    <MemoryRouter>
      <DayGrid
        date={date}
        trips={trips}
        entries={entries}
        now={middayOnTheFifteenth}
      />
    </MemoryRouter>,
  )
}

beforeEach(async () => {
  await applyLanguage('en')
})

describe('DayGrid', () => {
  it('opens the add form at a free hour from its tap', () => {
    renderGrid('2031-05-15')

    expect(
      screen.getByRole('link', { name: 'Add an entry at 14:00' }),
    ).toHaveAttribute(
      'href',
      '/entries/new?trip=trip-river&date=2031-05-15&start=14%3A00&minutes=60',
    )
  })

  it('offers no free hour an entry covers', () => {
    renderGrid('2031-05-15')

    expect(
      screen.queryByRole('link', { name: 'Add an entry at 09:00' }),
    ).not.toBeInTheDocument()
  })

  it('links an entry’s block to the entry', () => {
    renderGrid('2031-05-15')

    expect(
      screen.getByRole('link', { name: /^Flower market/ }),
    ).toHaveAttribute('href', '/entries/entry-market')
  })

  it('draws the tail of an entry from the day before', () => {
    const late = anEntry({
      id: 'entry-late',
      title: 'Night train',
      startsOn: '2031-05-14',
      startTime: '22:00',
      endsOn: '2031-05-15',
      endTime: '01:00',
    })

    renderGrid('2031-05-15', [late])

    expect(screen.getByRole('link', { name: /^Night train/ })).toHaveAttribute(
      'href',
      '/entries/entry-late',
    )
  })

  it('marks now on the trip’s current date', () => {
    renderGrid('2031-05-15')

    expect(screen.getByRole('img', { name: 'Now, 12:00' })).toBeInTheDocument()
  })

  it('marks no now on another date', () => {
    renderGrid('2031-05-16')

    expect(screen.queryByRole('img', { name: /^Now/ })).not.toBeInTheDocument()
  })

  it('adds to the trip starting on a date two trips share', () => {
    const hill = aTrip({
      id: 'trip-hill',
      name: 'Trip to Đồi Sương',
      startsOn: '2031-05-20',
      endsOn: '2031-05-24',
      timeZone: 'Asia/Tokyo',
    })

    renderGrid('2031-05-20', [], [river, hill])

    expect(
      screen.getByRole('link', { name: 'Add an entry at 08:00' }),
    ).toHaveAttribute(
      'href',
      '/entries/new?trip=trip-hill&date=2031-05-20&start=08%3A00&minutes=60',
    )
    expect(
      screen.getByRole('link', { name: 'Add to Trip to Sông Mây' }),
    ).toBeInTheDocument()
  })

  it('says no trip falls on a day outside every trip', () => {
    renderGrid('2031-06-01', [])

    expect(screen.getByText('No trip falls on this day.')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /^Add an entry at/ }),
    ).not.toBeInTheDocument()
  })
})
