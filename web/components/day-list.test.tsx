import '@/i18n/setup'

import type { Entry } from '@shared/entries.ts'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'
import { aUser, failure, fakeApi, json, offline } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

type User = ReturnType<typeof userEvent.setup>

const dayPath = '/trips/trip-river/days/2031-05-15'

function dayWith(entries: Entry[]) {
  return fakeApi({
    'GET /auth/me': () => json(aUser()),
    'GET /trips/trip-river': () => json({ trip: aTrip(), entries }),
  })
}

/** Presses on the row, drags it left past the reveal, and lets go. */
async function swipeLeft(user: User, target: Element) {
  await user.pointer([
    { keys: '[TouchA>]', target, coords: { clientX: 300, clientY: 40 } },
    { pointerName: 'TouchA', target, coords: { clientX: 250, clientY: 41 } },
    { pointerName: 'TouchA', target, coords: { clientX: 200, clientY: 42 } },
    { keys: '[/TouchA]', target },
  ])
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
  // 09:30 on 15 May 2031 in Vietnam time, with only the clock faked.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2031-05-15T02:30:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('DayList', () => {
  it('offers Add on a day with nothing planned', async () => {
    dayWith([])
    renderRoute(dayPath)

    expect(
      await screen.findByText('Nothing planned this day yet.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add' })).toHaveAttribute(
      'href',
      '/entries/new?trip=trip-river&date=2031-05-15',
    )
  })

  it('collapses a done entry to its title, marked done', async () => {
    dayWith([
      anEntry({ title: 'Pho breakfast', startTime: '07:00', endTime: '08:00' }),
    ])
    const user = userEvent.setup()
    renderRoute(dayPath)

    await user.click(await screen.findByRole('button', { name: /^Done:/ }))

    const row = screen.getByRole('link', { name: /Pho breakfast/ })
    expect(row).toHaveTextContent('Done, Pho breakfast')
    expect(row).not.toHaveTextContent('Happening now')
  })

  it('expands the entry happening now with its time left', async () => {
    dayWith([
      anEntry({ title: 'Flower market', startTime: '09:00', endTime: '10:15' }),
    ])
    renderRoute(dayPath)

    const card = await screen.findByRole('link', { name: /Flower market/ })
    expect(card).toHaveTextContent('Happening now · 45 min left')
  })

  it('keeps the loaded day and says so when a background refresh fails', async () => {
    let reads = 0
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () =>
        reads++ === 0
          ? json({ trip: aTrip(), entries: [anEntry({ title: 'Lunch' })] })
          : failure('internal_error', 500),
    })
    const { client } = renderRoute(dayPath)

    await screen.findByText('Lunch')
    await act(() => client.refetchQueries())

    expect(
      await screen.findByText("Couldn't refresh, so this may be out of date"),
    ).toBeInTheDocument()
    expect(screen.getByText('Lunch')).toBeInTheDocument()
  })

  it('asks before a swiped Delete, and Keep it leaves the row', async () => {
    const api = dayWith([
      anEntry({ title: 'Sunset boat', startTime: '17:00', endTime: '18:00' }),
    ])
    const user = userEvent.setup()
    renderRoute(dayPath)

    await swipeLeft(user, await screen.findByText('Sunset boat'))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const sheet = await screen.findByRole('alertdialog', {
      name: 'Delete “Sunset boat”?',
    })
    await user.click(within(sheet).getByRole('button', { name: 'Keep it' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(screen.getByText('Sunset boat')).toBeInTheDocument()
    expect(api.requests.some(({ method }) => method === 'DELETE')).toBe(false)
  })
})

// The current day at 09:30: one entry done, one under way, one later.
const breakfast = anEntry({
  id: 'entry-breakfast',
  title: 'Pho breakfast',
  startTime: '07:00',
  endTime: '08:00',
})
const market = anEntry({
  id: 'entry-market',
  title: 'Flower market',
  startTime: '09:00',
  endTime: '10:15',
})
const boat = anEntry({
  id: 'entry-boat',
  title: 'Sunset boat',
  startTime: '17:00',
  endTime: '18:00',
})

/** Whether `a` comes before `b` in the document. */
function precedes(a: Element, b: Element) {
  return Boolean(
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
}

describe('DayList on the trip’s current date', () => {
  it('leads with the entry under way, then Next, with done folded away', async () => {
    dayWith([breakfast, market, boat])
    renderRoute(dayPath)

    const now = await screen.findByRole('link', { name: /Flower market/ })
    const next = screen.getByRole('heading', { name: 'Next' })
    const later = screen.getByRole('link', { name: /Sunset boat/ })

    expect(precedes(now, next)).toBe(true)
    expect(precedes(next, later)).toBe(true)
    expect(
      screen.queryByRole('link', { name: /Pho breakfast/ }),
    ).not.toBeInTheDocument()
  })

  it('names the done entries on a fold that opens on a press', async () => {
    dayWith([breakfast, market, boat])
    const user = userEvent.setup()
    renderRoute(dayPath)

    const fold = await screen.findByRole('button', {
      name: /Done: Pho breakfast/,
    })
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    await user.click(fold)

    expect(fold).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByRole('link', { name: /Pho breakfast/ }),
    ).toBeInTheDocument()
  })

  it('lists an unticked past entry first under Next, tagged not done', async () => {
    dayWith([{ ...breakfast, done: false }, market, boat])
    renderRoute(dayPath)

    const missed = await screen.findByRole('link', { name: /Pho breakfast/ })
    const later = screen.getByRole('link', { name: /Sunset boat/ })

    expect(missed).toHaveTextContent('Not done')
    expect(
      precedes(screen.getByRole('heading', { name: 'Next' }), missed),
    ).toBe(true)
    expect(precedes(missed, later)).toBe(true)
    expect(screen.queryByRole('button', { name: /^Done:/ })).toBeNull()
  })

  it('leads Next with no empty card once the entry under way is ticked', async () => {
    dayWith([{ ...market, done: true }, boat])
    renderRoute(dayPath)

    const next = await screen.findByRole('heading', { name: 'Next' })

    expect(screen.queryByText(/Happening now/)).toBeNull()
    expect(
      screen.getByRole('button', { name: /Done: Flower market/ }),
    ).toBeInTheDocument()
    expect(
      precedes(next, screen.getByRole('link', { name: /Sunset boat/ })),
    ).toBe(true)
  })

  it('keeps an earlier day as one list in start order, with no fold', async () => {
    dayWith([
      { ...breakfast, startsOn: '2031-05-14', endsOn: '2031-05-14' },
      { ...boat, startsOn: '2031-05-14', endsOn: '2031-05-14' },
    ])
    renderRoute('/trips/trip-river/days/2031-05-14')

    const first = await screen.findByRole('link', { name: /Pho breakfast/ })

    expect(
      precedes(first, screen.getByRole('link', { name: /Sunset boat/ })),
    ).toBe(true)
    expect(screen.queryByRole('heading', { name: 'Next' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Done:/ })).toBeNull()
  })
})

describe('the check circle', () => {
  it('ticks a later entry at the version read and offers Undo', async () => {
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () =>
        json({ trip: aTrip(), entries: [{ ...boat, version: 4 }] }),
      'PATCH /entries/entry-boat': () =>
        json({ entry: { ...boat, version: 5, done: true }, changeId: 'c1' }),
    })
    const user = userEvent.setup()
    renderRoute(dayPath)

    await user.click(
      await screen.findByRole('button', { name: 'Check off “Sunset boat”' }),
    )

    expect(await screen.findByText('Checked off “Sunset boat”')).toBeVisible()
    const patch = api.requests.find(({ method }) => method === 'PATCH')
    expect(patch?.body).toEqual({ version: 4, done: true })
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('unticks a done entry, sending done false', async () => {
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () =>
        json({ trip: aTrip(), entries: [{ ...boat, done: true }] }),
      'PATCH /entries/entry-boat': () =>
        json({ entry: { ...boat, version: 2, done: false }, changeId: 'c1' }),
    })
    const user = userEvent.setup()
    renderRoute(dayPath)

    await user.click(await screen.findByRole('button', { name: /^Done:/ }))
    await user.click(
      screen.getByRole('button', { name: 'Uncheck “Sunset boat”' }),
    )

    await screen.findByText('Unchecked “Sunset boat”')
    const patch = api.requests.find(({ method }) => method === 'PATCH')
    expect(patch?.body).toEqual({ version: 1, done: false })
  })

  it('shows the tick at once and holds a second press until the day reads again', async () => {
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [boat] }),
      'PATCH /entries/entry-boat': () =>
        json({ entry: { ...boat, version: 2, done: true }, changeId: 'c1' }),
    })
    const user = userEvent.setup()
    renderRoute(dayPath)

    await user.click(
      await screen.findByRole('button', { name: 'Check off “Sunset boat”' }),
    )
    await screen.findByText('Checked off “Sunset boat”')
    await user.click(
      screen.getByRole('button', { name: 'Uncheck “Sunset boat”' }),
    )

    const patches = api.requests.filter(({ method }) => method === 'PATCH')
    expect(patches).toHaveLength(1)
  })

  it('names a refused tick on the status bar, which outlives the row', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [boat] }),
      'PATCH /entries/entry-boat': () => failure('edit_conflict', 409),
    })
    const user = userEvent.setup()
    renderRoute(dayPath)

    await user.click(
      await screen.findByRole('button', { name: 'Check off “Sunset boat”' }),
    )

    expect(await screen.findByRole('status')).toHaveTextContent(
      'This activity changed just now. Look at the circle, then press it again if needed.',
    )
    expect(screen.queryByRole('alert')).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Check off “Sunset boat”' }),
    ).toBeInTheDocument()
  })

  it('keeps a lost tick under its row, since nothing re-reads the day', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [boat] }),
      'PATCH /entries/entry-boat': () => offline(),
    })
    const user = userEvent.setup()
    renderRoute(dayPath)

    await user.click(
      await screen.findByRole('button', { name: 'Check off “Sunset boat”' }),
    )

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Check off “Sunset boat”' }),
    ).toBeInTheDocument()
  })

  it('sits beside the row link rather than inside it', async () => {
    dayWith([boat])
    renderRoute(dayPath)

    const check = await screen.findByRole('button', {
      name: 'Check off “Sunset boat”',
    })

    expect(check.closest('a')).toBeNull()
  })

  it('carries a circle on the entry under way', async () => {
    dayWith([market])
    renderRoute(dayPath)

    expect(
      await screen.findByRole('button', { name: 'Check off “Flower market”' }),
    ).toBeInTheDocument()
  })

  it('waits offline with the reason, and sends nothing', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const api = dayWith([boat])
    const user = userEvent.setup()
    renderRoute(dayPath)

    const check = await screen.findByRole('button', {
      name: 'Check off “Sunset boat”',
    })
    await user.click(check)

    expect(check).toHaveAttribute('aria-disabled', 'true')
    expect(check).toHaveAttribute('aria-describedby', 'offline-reason')
    expect(api.requests.some(({ method }) => method === 'PATCH')).toBe(false)
  })
})

describe('the row order', () => {
  it('leads a later row with the check, then the kind, the title, and the time', async () => {
    dayWith([boat])
    renderRoute(dayPath)

    const check = await screen.findByRole('button', {
      name: 'Check off “Sunset boat”',
    })
    const kind = screen.getByRole('img', { name: 'Sights' })
    const title = screen.getByText('Sunset boat')
    const time = screen.getByText('17:00')

    expect(precedes(check, kind)).toBe(true)
    expect(precedes(kind, title)).toBe(true)
    expect(precedes(title, time)).toBe(true)
  })

  it('leads a done row with its check, then the kind and the title', async () => {
    dayWith([breakfast])
    const user = userEvent.setup()
    renderRoute(dayPath)

    await user.click(await screen.findByRole('button', { name: /^Done:/ }))
    const check = screen.getByRole('button', {
      name: 'Uncheck “Pho breakfast”',
    })
    const kind = screen.getByRole('img', { name: 'Sights' })
    const row = screen.getByRole('link', { name: /Pho breakfast/ })

    expect(precedes(check, kind)).toBe(true)
    expect(row).toContainElement(kind)
  })

  it('leads the entry under way with its check, as every row does', async () => {
    dayWith([market])
    renderRoute(dayPath)

    const check = await screen.findByRole('button', {
      name: 'Check off “Flower market”',
    })
    const title = screen.getByText('Flower market')

    expect(precedes(check, title)).toBe(true)
  })
})
