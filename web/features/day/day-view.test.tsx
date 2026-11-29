import '@/i18n/setup'

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'

import { applyLanguage } from '@/i18n/setup'
import { aTrip } from '@/test/calendar'
import { aUser, fakeApi, json } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

import { DayView } from './day-view'

const addName = 'Add an activity on Thursday, May 15'

function renderDay(isHome: boolean) {
  render(
    <MemoryRouter>
      <DayView
        trip={aTrip()}
        entries={[]}
        date="2031-05-15"
        today="2031-05-15"
        inTrip={() => true}
        dayHref={(date) => `/?date=${date}`}
        isHome={isHome}
      />
    </MemoryRouter>,
  )
  return screen.getByRole('heading', { level: 1 })
}

/** The trip under way on the faked clock, 13 to 20 May. */
function tripUnderWay() {
  fakeApi({
    'GET /auth/me': () => json(aUser()),
    'GET /trips': () => json({ trips: [aTrip()] }),
    'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [] }),
  })
}

async function findStrip() {
  return screen.findByRole('navigation', { name: 'Days' })
}

beforeEach(async () => {
  await applyLanguage('en')
  // 09:30 on Thursday 15 May 2031 in Vietnam time, with only the clock faked.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2031-05-15T02:30:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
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

describe('the strip on Today', () => {
  it('reaches four days back and eleven ahead of the open day', async () => {
    tripUnderWay()
    renderRoute('/')

    const days = within(await findStrip()).getAllByRole('listitem')

    expect(days).toHaveLength(16)
    expect(within(days[0]).getByRole('link')).toHaveAccessibleName(
      'Sunday, May 11',
    )
    expect(within(days[15]).getByRole('link')).toHaveAccessibleName(
      'Monday, May 26',
    )
  })

  it('swaps the picked day in place, keeping Today lit', async () => {
    tripUnderWay()
    const user = userEvent.setup()
    const { router } = renderRoute('/')

    await user.click(
      within(await findStrip()).getByRole('link', { name: 'Saturday, May 17' }),
    )

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Saturday, May 17',
      }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    expect(router.state.location.search).toBe('?date=2031-05-17')
    const [sidebar] = screen.getAllByRole('navigation')
    expect(
      within(sidebar).getByRole('link', { name: 'Today' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('offers the Today pill only away from today, leading home', async () => {
    tripUnderWay()
    renderRoute('/?date=2031-05-17')

    const strip = await findStrip()

    expect(within(strip).getByRole('link', { name: 'Today' })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it('leaves the pill out on today', async () => {
    tripUnderWay()
    renderRoute('/')

    const strip = await findStrip()

    expect(
      within(strip).queryByRole('link', { name: 'Today' }),
    ).not.toBeInTheDocument()
  })

  it('opens a day outside every trip as an empty day whose Add waits', async () => {
    tripUnderWay()
    renderRoute('/?date=2031-05-22')

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Thursday, May 22',
      }),
    ).toBeInTheDocument()
    const add = screen.getByRole('button', {
      name: 'Add an activity on Thursday, May 22',
    })
    expect(add).toHaveAttribute('aria-disabled', 'true')
    expect(add).toHaveAccessibleDescription('This day is outside every trip.')
  })

  it('opens the trip under way on a changeover day, not the one starting', async () => {
    const hills = aTrip({
      id: 'trip-hills',
      name: 'Trip to Đồi Sương',
      startsOn: '2031-05-20',
      endsOn: '2031-05-25',
    })
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => json({ trips: [aTrip(), hills] }),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [] }),
      'GET /trips/trip-hills': () => json({ trip: hills, entries: [] }),
    })
    // 09:30 on 20 May in Vietnam time, the river trip's last day.
    vi.setSystemTime(new Date('2031-05-20T02:30:00Z'))
    renderRoute('/')

    expect(
      await screen.findByRole('link', {
        name: 'Trip to Sông Mây · day 8 of 8',
      }),
    ).toBeInTheDocument()
  })
})

describe('the drilled day', () => {
  it('keeps its picks on the trip route, with Back and no pill', async () => {
    tripUnderWay()
    const user = userEvent.setup()
    const { router } = renderRoute('/trips/trip-river/days/2031-05-17')

    const strip = await findStrip()
    await user.click(
      within(strip).getByRole('link', { name: 'Tuesday, May 13' }),
    )

    expect(router.state.location.pathname).toBe(
      '/trips/trip-river/days/2031-05-13',
    )
    expect(screen.getByRole('link', { name: 'Back' })).toBeInTheDocument()
    expect(
      within(strip).queryByRole('link', { name: 'Today' }),
    ).not.toBeInTheDocument()
  })

  it('opens a day past the trip as an empty day, not a blank page', async () => {
    tripUnderWay()
    renderRoute('/trips/trip-river/days/2031-05-21')

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Wednesday, May 21',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText("This day isn't part of the trip."),
    ).toBeInTheDocument()
    expect(await findStrip()).toBeInTheDocument()
  })
})
