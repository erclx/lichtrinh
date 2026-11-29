import '@/i18n/setup'

import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'

import { weekDays } from './calendar-range'
import { WeekGrid } from './week-grid'

const river = aTrip()
const market = anEntry({ startTime: '09:00', endTime: '10:00' })
// The grid draws 44px an hour, so 638px down is 14:30 on the dot.
const halfPastTwo = 14.5 * 44

function renderWeek() {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <WeekGrid
            days={weekDays('2031-05-15', [river])}
            entries={[market]}
            today="2031-05-15"
            dayHref={(date) => `/calendar?view=day&date=${date}`}
          />
        ),
      },
      { path: '/entries/new', element: <p>Add form</p> },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

function column(name: string) {
  return screen.getByRole('listitem', { name })
}

beforeEach(async () => {
  await applyLanguage('en')
})

describe('WeekGrid', () => {
  it('opens the add form at the half hour clicked on a trip day', async () => {
    const router = renderWeek()

    fireEvent.click(column('Thursday, May 15'), { clientY: halfPastTwo })

    expect(await screen.findByText('Add form')).toBeInTheDocument()
    expect(router.state.location.search).toBe(
      '?trip=trip-river&date=2031-05-15&start=14%3A30&minutes=60',
    )
  })

  it('follows the pointer on a trip day with a slot naming its time', () => {
    renderWeek()

    fireEvent.pointerMove(column('Thursday, May 15'), { clientY: halfPastTwo })

    expect(screen.getByText('+ Add at 14:30')).toBeInTheDocument()
  })

  it('takes no add on a day outside every trip', () => {
    const router = renderWeek()
    const monday = column('Monday, May 12')

    fireEvent.pointerMove(monday, { clientY: halfPastTwo })
    fireEvent.click(monday, { clientY: halfPastTwo })

    expect(screen.queryByText(/^\+ Add at/)).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('opens an entry from its block rather than adding over it', async () => {
    const router = renderWeek()

    fireEvent.click(screen.getByRole('link', { name: /^Flower market/ }), {
      clientY: 9 * 44,
    })

    expect(router.state.location.pathname).toBe('/entries/entry-market')
  })
})
