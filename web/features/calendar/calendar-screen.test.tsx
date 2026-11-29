import '@/i18n/setup'

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'
import { aUser, fakeApi, json } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

const river = aTrip()
const hill = aTrip({
  id: 'trip-hill',
  name: 'Trip to Đồi Sương',
  startsOn: '2031-05-22',
  endsOn: '2031-05-24',
  color: 'amber',
})
const coast = aTrip({
  id: 'trip-coast',
  name: 'Trip to Bờ Cát',
  startsOn: '2031-05-27',
  endsOn: '2031-05-29',
  color: 'plum',
})
const island = aTrip({
  id: 'trip-island',
  name: 'Trip to Đảo Lam',
  startsOn: '2031-06-03',
  endsOn: '2031-06-07',
  color: 'cobalt',
})

const market = anEntry({ title: 'Flower market', startsOn: '2031-05-15' })

function calendarApi(entries: Record<string, unknown[]> = {}) {
  return fakeApi({
    'GET /auth/me': () => json(aUser()),
    'GET /trips': () => json({ trips: [river, hill, coast, island] }),
    ...Object.fromEntries(
      Object.entries(entries).map(([query, list]) => [
        `GET /entries?${query}`,
        () => json({ entries: list }),
      ]),
    ),
  })
}

// Noon UTC on 15 May 2031 reads as 15 May on almost every device's clock,
// so the unfiltered calendar's device date holds wherever the suite runs.
const noonOnTheFifteenth = new Date('2031-05-15T12:00:00Z')

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(noonOnTheFifteenth)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('CalendarScreen', () => {
  it('opens on the month holding today, every trip shown', async () => {
    calendarApi({ 'from=2031-04-28&to=2031-06-01': [market] })
    renderRoute('/calendar')

    expect(
      await screen.findByRole('link', {
        name: 'Thursday, May 15, Trip to Sông Mây, 1 entry',
      }),
    ).toHaveAttribute('aria-current', 'date')
    expect(
      screen.getByRole('checkbox', { name: 'Show Trip to Sông Mây' }),
    ).toBeChecked()
  })

  it('lists only the trips touching the month in the legend', async () => {
    calendarApi({ 'from=2031-04-28&to=2031-06-01': [] })
    renderRoute('/calendar')

    const legend = await screen.findByRole('list', { name: 'Trips to show' })

    expect(
      within(legend)
        .getAllByRole('checkbox')
        .map((box) => box.getAttribute('aria-label')),
    ).toEqual([
      'Show Trip to Sông Mây',
      'Show Trip to Đồi Sương',
      'Show Trip to Bờ Cát',
    ])
  })

  it('switches to the week and keeps the view in the address', async () => {
    const user = userEvent.setup()
    calendarApi({
      'from=2031-04-28&to=2031-06-01': [market],
      'from=2031-05-11&to=2031-05-18': [market],
    })
    const { router } = renderRoute('/calendar')
    await screen.findByRole('heading', { name: 'May 2031' })

    await user.click(screen.getByRole('button', { name: 'Week' }))

    expect(
      await screen.findByRole('link', { name: 'Thursday, May 15, 1 entry' }),
    ).toHaveAttribute('href', '/calendar?view=day&date=2031-05-15')
    expect(router.state.location.search).toBe('?view=week&date=2031-05-15')
  })

  it('draws the week as hour columns from 768px', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(min-width: 768px)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    calendarApi({ 'from=2031-05-11&to=2031-05-18': [market] })
    renderRoute('/calendar?view=week&date=2031-05-15')

    expect(
      await screen.findByRole('link', { name: /^Flower market/ }),
    ).toHaveAttribute('href', '/entries/entry-market')
    expect(
      screen.getByRole('link', { name: 'Thursday, May 15, 1 entry' }),
    ).toHaveAttribute('href', '/calendar?view=day&date=2031-05-15')
    expect(
      screen.queryByRole('region', { name: /^Trip to Sông Mây/ }),
    ).not.toBeInTheDocument()
  })

  it('hides two of three trips with their ticks, adding no Back step', async () => {
    const user = userEvent.setup()
    calendarApi({ 'from=2031-04-28&to=2031-06-01': [] })
    const { router } = renderRoute('/calendar?view=month&date=2031-05-15')

    await user.click(
      await screen.findByRole('checkbox', { name: 'Show Trip to Đồi Sương' }),
    )
    await user.click(
      screen.getByRole('checkbox', { name: 'Show Trip to Bờ Cát' }),
    )

    expect(router.state.location.search).toBe(
      '?view=month&date=2031-05-15&hide=trip-hill&hide=trip-coast',
    )
    expect(router.state.historyAction).toBe('REPLACE')
    expect(
      screen.getByRole('link', { name: 'Friday, May 23' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Thursday, May 15, Trip to Sông Mây' }),
    ).toBeInTheDocument()
  })

  it('keeps the view, the date, and the hidden trips after a reload', async () => {
    calendarApi({ 'from=2031-05-18&to=2031-05-25': [] })
    renderRoute('/calendar?view=week&date=2031-05-22&hide=trip-hill')

    expect(
      await screen.findByRole('checkbox', { name: 'Show Trip to Đồi Sương' }),
    ).not.toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Show Trip to Sông Mây' }),
    ).toBeChecked()
    expect(
      screen.queryByRole('region', { name: /^Trip to Đồi Sương/ }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Week' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('jumps to the first date of a trip from its name and shows it', async () => {
    calendarApi({ 'from=2031-04-28&to=2031-06-01': [] })
    renderRoute('/calendar?view=month&date=2031-05-15&hide=trip-coast')

    const legend = await screen.findByRole('list', { name: 'Trips to show' })

    expect(
      await within(legend).findByRole('link', { name: /^Trip to Bờ Cát/ }),
    ).toHaveAttribute('href', '/calendar?view=month&date=2031-05-27')
  })

  it('ignores a hidden id no trip holds', async () => {
    calendarApi({ 'from=2031-04-28&to=2031-06-01': [] })
    renderRoute('/calendar?view=month&date=2031-05-15&hide=trip-gone')
    await screen.findByRole('list', { name: 'Trips to show' })

    expect(screen.getByRole('link', { name: 'Next month' })).toHaveAttribute(
      'href',
      '/calendar?view=month&date=2031-06-01',
    )
  })

  it('offers every trip back when each one in the month is hidden', async () => {
    calendarApi({ 'from=2031-04-28&to=2031-06-01': [] })
    renderRoute(
      '/calendar?view=month&date=2031-05-15&hide=trip-river&hide=trip-hill&hide=trip-coast',
    )

    expect(
      await screen.findByText('Every trip this month is hidden.'),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
    expect(
      screen.getByRole('link', { name: 'Show all trips' }),
    ).toHaveAttribute('href', '/calendar?view=month&date=2031-05-15')
  })

  it('still draws a month no trip falls in, saying so', async () => {
    calendarApi({ 'from=2031-07-28&to=2031-08-31': [] })
    renderRoute('/calendar?view=month&date=2031-08-10')

    expect(
      await screen.findByText('No trip falls in this month.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Friday, August 1' }),
    ).toBeInTheDocument()
  })

  it('orders the views from the shortest span up', async () => {
    calendarApi({ 'from=2031-04-28&to=2031-06-01': [] })
    renderRoute('/calendar')

    const views = await screen.findByRole('group', { name: 'Calendar view' })

    expect(
      within(views)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Day', 'Week', 'Month', 'Year'])
  })

  it('draws the year without reading any entries', async () => {
    const api = calendarApi()
    renderRoute('/calendar?view=year&date=2031-05-15')

    expect(
      await screen.findByRole('link', { name: 'June 2031, Trip to Đảo Lam' }),
    ).toBeInTheDocument()
    expect(
      api.requests.filter((request) => request.path.startsWith('/entries')),
    ).toEqual([])
  })

  it('opens a month of the year in Month, keeping the hidden trips', async () => {
    const user = userEvent.setup()
    calendarApi({ 'from=2031-05-26&to=2031-07-06': [] })
    const { router } = renderRoute(
      '/calendar?view=year&date=2031-05-15&hide=trip-hill',
    )

    await user.click(
      await screen.findByRole('link', { name: 'June 2031, Trip to Đảo Lam' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'June 2031' }),
    ).toBeInTheDocument()
    expect(router.state.location.search).toBe(
      '?view=month&date=2031-06-01&hide=trip-hill',
    )
  })

  it('draws the day as an hour grid with a tail from the night before', async () => {
    const train = anEntry({
      id: 'entry-train',
      title: 'Night train',
      startsOn: '2031-05-14',
      startTime: '22:00',
      endsOn: '2031-05-15',
      endTime: '01:00',
    })
    calendarApi({ 'from=2031-05-14&to=2031-05-15': [market, train] })
    renderRoute('/calendar?view=day&date=2031-05-15')

    expect(
      await screen.findByRole('link', { name: /^Flower market/ }),
    ).toHaveAttribute('href', '/entries/entry-market')
    expect(screen.getByRole('link', { name: /^Night train/ })).toHaveAttribute(
      'href',
      '/entries/entry-train',
    )
    expect(
      screen.getByRole('link', { name: 'Add an entry at 14:00' }),
    ).toBeInTheDocument()
  })
})
