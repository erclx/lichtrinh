import '@/i18n/setup'

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { calendarKeys } from '@/calendar-data/queries'
import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'
import { aUser, failure, fakeApi, json } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

type User = ReturnType<typeof userEvent.setup>

const addPath = '/entries/new?trip=trip-river&date=2031-05-15'
const tripKey = calendarKeys.trip('trip-river')
const lunch = anEntry({
  id: 'entry-lunch',
  title: 'Lunch',
  startTime: '12:00',
  endTime: '13:30',
})

async function choose(user: User, field: RegExp, option: string) {
  await user.click(screen.getByRole('button', { name: field }))
  const sheet = await screen.findByRole('dialog')
  await user.click(within(sheet).getByRole('radio', { name: option }))
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('EntryForm', () => {
  it('reads a cost by the marks it was typed in, across a language switch', async () => {
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () =>
        json({ trip: aTrip({ currency: 'EUR' }), entries: [] }),
      'POST /entries': () =>
        json({ entry: anEntry({ title: 'Museum' }), changeId: 'c1' }, 201),
    })
    const user = userEvent.setup()
    await applyLanguage('vi')
    renderRoute(addPath)

    await user.type(await screen.findByLabelText('Tên hoạt động'), 'Museum')
    await user.type(screen.getByLabelText('Chi phí dự tính'), '12,50')
    await act(() => applyLanguage('en'))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByText('Added “Museum”')
    expect(api.requests.find(({ method }) => method === 'POST')?.body).toEqual(
      expect.objectContaining({ costMinor: 1250 }),
    )
  })

  it('keeps the form and what was typed when a background refresh fails', async () => {
    let reads = 0
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () =>
        reads++ === 0
          ? json({ trip: aTrip(), entries: [] })
          : failure('internal_error', 500),
    })
    const user = userEvent.setup()
    const { client } = renderRoute(addPath)

    await user.type(await screen.findByLabelText('What is it?'), 'Museum')
    await act(() => client.refetchQueries())
    // The cache tells React on a later tick, so settle on the failed state.
    await waitFor(() =>
      expect(client.getQueryState(tripKey)?.status).toBe('error'),
    )

    expect(screen.getByLabelText('What is it?')).toHaveValue('Museum')
  })

  it('starts after the day’s last entry for an hour', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [lunch] }),
    })
    renderRoute(addPath)

    expect(
      await screen.findByRole('button', { name: 'Starts 14:00' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1 hr' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('opens on the start and length the address asks for', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [lunch] }),
    })
    renderRoute(`${addPath}&start=16:15&minutes=90`)

    expect(
      await screen.findByRole('button', { name: 'Starts 16:15' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ends at 17:45')).toBeInTheDocument()
  })

  it('falls back to the usual prefill on an address it cannot read', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [lunch] }),
    })
    renderRoute(`${addPath}&start=25:00&minutes=0`)

    expect(
      await screen.findByRole('button', { name: 'Starts 14:00' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ends at 15:00')).toBeInTheDocument()
  })

  it('refuses a missing title and keeps what was typed', async () => {
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [] }),
    })
    const user = userEvent.setup()
    renderRoute(addPath)

    await user.type(await screen.findByLabelText('Estimated cost'), '50.000')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Enter what it is')).toBeInTheDocument()
    expect(screen.getByLabelText('What is it?')).toHaveFocus()
    expect(screen.getByLabelText('Estimated cost')).toHaveValue('50.000')
    expect(api.requests.some(({ method }) => method === 'POST')).toBe(false)
  })

  it('saves the end its start and length make, past midnight', async () => {
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [] }),
      'POST /entries': () =>
        json({ entry: anEntry({ title: 'Night boat' }), changeId: 'c1' }, 201),
    })
    const user = userEvent.setup()
    renderRoute(addPath)

    await user.type(await screen.findByLabelText('What is it?'), 'Night boat')
    await choose(user, /^Starts/, '23:00')
    await user.click(screen.getByRole('button', { name: '2 hr' }))
    expect(screen.getByText('Ends at 01:00 the next day')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByText('Added “Night boat”')
    expect(api.requests.find(({ method }) => method === 'POST')?.body).toEqual(
      expect.objectContaining({
        title: 'Night boat',
        startsOn: '2031-05-15',
        startTime: '23:00',
        endsOn: '2031-05-16',
        endTime: '01:00',
      }),
    )
  })

  it('sets an exact start from the wheels opened by Custom', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [] }),
    })
    const user = userEvent.setup()
    renderRoute(addPath)

    await screen.findByLabelText('What is it?')
    expect(screen.queryByRole('listbox', { name: 'Hour' })).toBeNull()
    await choose(user, /^Starts/, '08:00')
    await choose(user, /^Starts/, 'Custom')
    const minutes = screen.getByRole('listbox', { name: 'Minute' })
    await user.click(within(minutes).getByRole('option', { name: '15' }))

    expect(
      screen.getByRole('button', { name: 'Starts 08:15' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ends at 09:15')).toBeInTheDocument()
  })

  it.each([
    { label: 'an off-step start', startTime: '09:07', endTime: '10:07' },
    { label: 'a length no chip offers', startTime: '12:00', endTime: '14:30' },
    { label: 'a seven-hour length', startTime: '09:00', endTime: '16:00' },
  ])('saves $label unchanged when only the title moves', async (stored) => {
    const entry = anEntry({
      id: 'entry-odd',
      startTime: stored.startTime,
      endTime: stored.endTime,
    })
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /entries/entry-odd': () => json({ entry }),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [entry] }),
      'PATCH /entries/entry-odd': () =>
        json({ entry: { ...entry, version: 2 }, changeId: 'c3' }),
    })
    const user = userEvent.setup()
    renderRoute('/entries/entry-odd/edit')

    const title = await screen.findByLabelText('What is it?')
    await user.type(title, ' again')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await screen.findByText(`Saved “${entry.title}”`)
    expect(api.requests.find(({ method }) => method === 'PATCH')?.body).toEqual(
      expect.objectContaining({
        startTime: stored.startTime,
        endsOn: entry.endsOn,
        endTime: stored.endTime,
      }),
    )
  })

  it('opens an off-step start on its own minute in the wheel', async () => {
    const entry = anEntry({ startTime: '09:07', endTime: '10:07' })
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /entries/entry-market': () => json({ entry }),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [entry] }),
    })
    renderRoute('/entries/entry-market/edit')

    const minutes = await screen.findByRole('listbox', { name: 'Minute' })

    expect(
      within(minutes).getByRole('option', { selected: true }),
    ).toHaveTextContent('07')
    expect(
      screen.getByRole('button', { name: 'Starts 09:07' }),
    ).toBeInTheDocument()
  })

  it('opens a length no chip offers on the steppers as stored', async () => {
    const entry = anEntry({ startTime: '09:00', endTime: '16:00' })
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /entries/entry-market': () => json({ entry }),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [entry] }),
    })
    renderRoute('/entries/entry-market/edit')

    expect(
      await screen.findByRole('group', { name: 'Hours' }),
    ).toHaveTextContent('7 hr')
    expect(screen.getByRole('button', { name: 'Other' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('moves an edit to another day of the trip, end and all', async () => {
    const entry = anEntry({
      startTime: '23:00',
      endsOn: '2031-05-16',
      endTime: '01:00',
    })
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /entries/entry-market': () => json({ entry }),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [entry] }),
      'PATCH /entries/entry-market': () =>
        json({ entry: { ...entry, version: 2 }, changeId: 'c4' }),
    })
    const user = userEvent.setup()
    renderRoute('/entries/entry-market/edit')

    await screen.findByRole('button', { name: /^Day/ })
    await choose(user, /^Day/, 'Sat, May 17')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await screen.findByText(`Saved “${entry.title}”`)
    expect(api.requests.find(({ method }) => method === 'PATCH')?.body).toEqual(
      expect.objectContaining({ startsOn: '2031-05-17', endsOn: '2031-05-18' }),
    )
  })

  it('offers only the trip’s days, naming the trip on the Day row', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [] }),
    })
    const user = userEvent.setup()
    renderRoute(addPath)

    const day = await screen.findByRole('button', { name: 'Day Thu, May 15' })
    expect(day).toHaveTextContent('Trip to Sông Mây')
    await user.click(day)
    const days = within(await screen.findByRole('dialog')).getAllByRole('radio')

    expect(days.map((option) => option.textContent)).toEqual([
      'Tue, May 13',
      'Wed, May 14',
      'Thu, May 15',
      'Fri, May 16',
      'Sat, May 17',
      'Sun, May 18',
      'Mon, May 19',
      'Tue, May 20',
    ])
  })

  it('runs its rows from the name down to the notes', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [] }),
    })
    renderRoute(addPath)

    const rows = [
      await screen.findByLabelText('What is it?'),
      screen.getByRole('button', { name: /^Day/ }),
      screen.getByRole('group', { name: 'Kind' }),
      screen.getByRole('button', { name: /^Starts/ }),
      screen.getByRole('group', { name: 'How long' }),
      screen.getByLabelText('Estimated cost'),
      screen.getByLabelText('Notes'),
    ]

    const order = rows.map((row) =>
      [
        ...document.querySelectorAll('input, button, textarea, [role="group"]'),
      ].indexOf(row),
    )
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(new Set(order).size).toBe(rows.length)
  })

  it('keeps Delete out of the form, below Save', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /entries/entry-market': () => json({ entry: anEntry() }),
      'GET /trips/trip-river': () =>
        json({ trip: aTrip(), entries: [anEntry()] }),
    })
    renderRoute('/entries/entry-market/edit')

    const save = await screen.findByRole('button', { name: 'Save changes' })
    const remove = screen.getByRole('button', { name: 'Delete this activity' })

    expect(save.closest('form')).not.toContainElement(remove)
    expect(
      save.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('says another person changed it, keeps the typing, and saves on the new version', async () => {
    let saves = 0
    let read = 0
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /entries/entry-lunch': () =>
        json({ entry: { ...lunch, version: read++ === 0 ? 1 : 2 } }),
      'GET /trips/trip-river': () => json({ trip: aTrip(), entries: [lunch] }),
      'PATCH /entries/entry-lunch': () =>
        saves++ === 0
          ? failure('edit_conflict', 409)
          : json({ entry: { ...lunch, version: 3 }, changeId: 'c2' }),
    })
    const user = userEvent.setup()
    renderRoute('/entries/entry-lunch/edit')

    const title = await screen.findByLabelText('What is it?')
    await user.clear(title)
    await user.type(title, 'Lunch with the family')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(
      await screen.findByText(
        'Someone else changed this activity just now. Check it and save again.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('What is it?')).toHaveValue(
      'Lunch with the family',
    )
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await screen.findByText('Saved “Lunch”')

    const versions = api.requests
      .filter(({ method }) => method === 'PATCH')
      .map(({ body }) => (body as { version: number }).version)
    expect(versions).toEqual([1, 2])
  })
})
