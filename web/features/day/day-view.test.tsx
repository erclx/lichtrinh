import '@/i18n/setup'

import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import { applyLanguage } from '@/i18n/setup'
import { aTrip } from '@/test/calendar'

import { DayView } from './day-view'

const addName = 'Add an activity on Thursday, May 15'

function renderDay(isHome: boolean) {
  render(
    <MemoryRouter>
      <DayView trip={aTrip()} entries={[]} date="2031-05-15" isHome={isHome} />
    </MemoryRouter>,
  )
  return screen.getByRole('heading', { level: 1 })
}

beforeEach(async () => {
  await applyLanguage('en')
})

afterEach(() => {
  vi.restoreAllMocks()
})

function follows(first: Element, second: Element) {
  return Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
}

describe('the day header', () => {
  it('puts Add after the date on Today, with no Back', () => {
    const heading = renderDay(true)

    const add = screen.getByRole('link', { name: addName })
    expect(follows(heading, add)).toBe(true)
    expect(screen.queryByRole('link', { name: 'Back' })).not.toBeInTheDocument()
  })

  it('leads the day page with Back and follows the date with Add', () => {
    const heading = renderDay(false)

    const add = screen.getByRole('link', { name: addName })
    const back = screen.getByRole('link', { name: 'Back' })
    expect(follows(back, heading)).toBe(true)
    expect(follows(heading, add)).toBe(true)
  })

  it('shows the waiting Add after the date when offline', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)

    const heading = renderDay(true)

    const add = screen.getByRole('button', { name: addName })
    expect(follows(heading, add)).toBe(true)
    expect(add).toHaveAttribute('aria-disabled', 'true')
  })
})
