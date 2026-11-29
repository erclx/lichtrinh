import '@/i18n/setup'

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'
import { anAddChange } from '@/test/chat'
import {
  aUser,
  failure,
  fakeApi,
  json,
  offline,
  type SeenRequest,
} from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

const created = aTrip({
  id: 'trip-new',
  name: 'Home visit to Hồ Bạc',
  startsOn: '2031-09-20',
  endsOn: '2031-09-24',
})

function tripRoutes(post = () => json({ trip: created, changeId: 'c1' }, 201)) {
  return fakeApi({
    'GET /auth/me': () => json(aUser()),
    'GET /trips': () => json({ trips: [] }),
    'POST /trips': post,
    'GET /trips/trip-new': () => json({ trip: created, entries: [] }),
  })
}

async function pickDates(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /^From/ }))
  const sheet = await screen.findByRole('dialog', { name: 'Trip dates' })
  await user.click(within(sheet).getByRole('button', { name: '20' }))
  await user.click(within(sheet).getByRole('button', { name: '24' }))
  await user.click(within(sheet).getByRole('button', { name: 'Done' }))
}

async function takeSuggestedZone(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole('button', {
      name: /^Suggested for VND: Ho Chi Minh/,
    }),
  )
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
  // Only the clock is faked, so the sheet opens on September 2031.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2031-09-15T03:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('TripForm', () => {
  it('refuses a missing name and sends nothing', async () => {
    const api = tripRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/new')

    await user.click(await screen.findByRole('button', { name: 'Create trip' }))

    const field = screen.getByLabelText('Trip name')
    expect(field).toHaveFocus()
    expect(field).toHaveAccessibleDescription('Enter a trip name')
    expect(api.requests.some(({ method }) => method === 'POST')).toBe(false)
  })

  it('names each field at fault and focuses the first', async () => {
    tripRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/new')

    await user.type(await screen.findByLabelText('Trip name'), 'Home visit')
    await user.click(screen.getByRole('button', { name: 'Create trip' }))

    const from = screen.getByRole('button', { name: /^From/ })
    expect(from).toHaveFocus()
    expect(from).toHaveAccessibleDescription('Pick the trip dates')
    expect(
      screen.getByRole('button', { name: /^Destination time zone/ }),
    ).toHaveAccessibleDescription('Pick the destination’s time zone')
  })

  it('takes both dates from one range sheet', async () => {
    const api = tripRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/new')

    await user.type(await screen.findByLabelText('Trip name'), 'Home visit')
    await pickDates(user)
    await takeSuggestedZone(user)
    expect(
      screen.getByRole('button', { name: 'From 9/20/2031' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'To 9/24/2031' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create trip' }))

    expect(
      await screen.findByRole('heading', { name: 'Home visit to Hồ Bạc' }),
    ).toBeInTheDocument()
    expect(api.requests.find(({ method }) => method === 'POST')?.body).toEqual(
      expect.objectContaining({
        name: 'Home visit',
        startsOn: '2031-09-20',
        endsOn: '2031-09-24',
        currency: 'VND',
        homeCurrency: 'USD',
      }),
    )
  })

  it('leaves the zone empty and refuses to guess it', async () => {
    const api = tripRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/new')

    await user.type(await screen.findByLabelText('Trip name'), 'Home visit')
    await pickDates(user)
    await user.click(screen.getByRole('button', { name: 'Create trip' }))

    const zone = screen.getByRole('button', {
      name: 'Destination time zone Pick a time zone',
    })
    expect(zone).toHaveFocus()
    expect(zone).toHaveAccessibleDescription('Pick the destination’s time zone')
    expect(api.requests.some(({ method }) => method === 'POST')).toBe(false)
  })

  it('saves the zone the currency suggests in one tap', async () => {
    const api = tripRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/new')

    await user.type(await screen.findByLabelText('Trip name'), 'Home visit')
    await pickDates(user)
    await takeSuggestedZone(user)
    await user.click(screen.getByRole('button', { name: 'Create trip' }))
    await screen.findByRole('heading', { name: 'Home visit to Hồ Bạc' })

    expect(api.requests.find(({ method }) => method === 'POST')?.body).toEqual(
      expect.objectContaining({
        timeZone: expect.stringMatching(/^Asia\/(Ho_Chi_Minh|Saigon)$/),
      }),
    )
  })

  it('offers no suggestion for a currency spent across zones', async () => {
    tripRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/new')

    await user.click(
      await screen.findByRole('button', { name: /^Trip currency/ }),
    )
    const sheet = await screen.findByRole('dialog', { name: 'Trip currency' })
    await user.type(within(sheet).getByRole('searchbox'), 'EUR')
    await user.click(within(sheet).getByRole('radio', { name: /^EUR/ }))

    expect(
      screen.queryByRole('button', { name: /^Suggested for/ }),
    ).not.toBeInTheDocument()
  })

  it('keeps what was typed when the save fails, and retries with the same id', async () => {
    const api = tripRoutes(offline)
    const user = userEvent.setup()
    renderRoute('/trips/new')

    await user.type(await screen.findByLabelText('Trip name'), 'Home visit')
    await pickDates(user)
    await takeSuggestedZone(user)
    await user.click(screen.getByRole('button', { name: 'Create trip' }))
    await screen.findByText('Not saved yet')
    await user.click(screen.getByRole('button', { name: 'Try saving again' }))
    await screen.findByText('Not saved yet')

    expect(screen.getByLabelText('Trip name')).toHaveValue('Home visit')
    const ids = api.requests
      .filter(({ method }) => method === 'POST')
      .map(({ body }) => (body as { id: string }).id)
    expect(ids).toHaveLength(2)
    expect(ids[0]).toBe(ids[1])
  })
})

describe('editing a trip', () => {
  const trip = aTrip()
  const market = anEntry()
  const lunch = anEntry({ id: 'entry-lunch', title: 'Lunch' })

  function editRoutes(
    patch: (request: SeenRequest) => Response = ({ body }) =>
      json({
        trip: { ...trip, ...(body as object), version: 2 },
        changeId: 'c-edit',
      }),
  ) {
    return fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => json({ trips: [trip] }),
      'GET /trips/trip-river': () => json({ trip, entries: [market, lunch] }),
      'PATCH /trips/trip-river': patch,
      'DELETE /trips/trip-river': () => json({ changeId: 'c-delete' }),
      'POST /changes/c-delete/undo': () =>
        json({ change: anAddChange({ id: 'c-undo', op: 'undo' }) }),
    })
  }

  it('opens from Edit on the trip page with the trip filled in', async () => {
    editRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/trip-river')

    await user.click(await screen.findByRole('link', { name: 'Edit' }))

    expect(
      await screen.findByRole('heading', { name: 'Edit trip' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Trip name')).toHaveValue('Trip to Sông Mây')
    expect(
      screen.getByRole('button', { name: 'From 5/13/2031' }),
    ).toBeInTheDocument()
  })

  // The runtime lists the zone under its old name alone, as Chromium does.
  it('names the trip’s zone even where the runtime lists it under another name', async () => {
    editRoutes()
    renderRoute('/trips/trip-river/edit')

    expect(
      await screen.findByRole('button', {
        name: /^Destination time zone Ho Chi Minh/,
      }),
    ).toBeInTheDocument()
  })

  it('saves at the version read and offers Undo', async () => {
    const api = editRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/trip-river/edit')

    const name = await screen.findByLabelText('Trip name')
    await user.clear(name)
    await user.type(name, 'Trip to Hồ Bạc')
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    expect(
      await screen.findByRole('button', { name: 'Undo' }),
    ).toBeInTheDocument()
    expect(api.requests.find(({ method }) => method === 'PATCH')?.body).toEqual(
      { version: 1, name: 'Trip to Hồ Bạc' },
    )
  })

  it('saves again after a conflict with only this person’s edits, at the new version', async () => {
    let answered = false
    const moved = { ...trip, version: 2, endsOn: '2031-05-21' }
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => json({ trips: [trip] }),
      'GET /trips/trip-river': () =>
        json({ trip: answered ? moved : trip, entries: [market, lunch] }),
      'PATCH /trips/trip-river': ({ body }) => {
        if (!answered) {
          answered = true
          return failure('edit_conflict', 409)
        }
        return json({
          trip: { ...moved, ...(body as object), version: 3 },
          changeId: 'c-edit',
        })
      },
    })
    const user = userEvent.setup()
    renderRoute('/trips/trip-river/edit')
    const name = await screen.findByLabelText('Trip name')
    await user.clear(name)
    await user.type(name, 'Trip to Hồ Bạc')
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    await user.click(
      await screen.findByRole('button', { name: 'Try saving again' }),
    )

    await screen.findByRole('button', { name: 'Undo' })
    expect(
      api.requests.filter(({ method }) => method === 'PATCH').at(-1)?.body,
    ).toEqual({ version: 2, name: 'Trip to Hồ Bạc' })
  })

  it('warns again on Retry when the zone changed after a failed save', async () => {
    const api = editRoutes(offline)
    const user = userEvent.setup()
    renderRoute('/trips/trip-river/edit')
    const name = await screen.findByLabelText('Trip name')
    await user.type(name, '!')
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    await screen.findByText('Not saved yet')

    await user.click(
      screen.getByRole('button', { name: /^Destination time zone/ }),
    )
    const zones = await screen.findByRole('dialog', {
      name: 'Destination time zone',
    })
    await user.type(within(zones).getByRole('searchbox'), 'Tokyo')
    await user.click(within(zones).getByRole('radio', { name: /Tokyo/ }))
    await user.click(screen.getByRole('button', { name: 'Try saving again' }))

    expect(await screen.findByRole('alertdialog')).toHaveTextContent(
      'keep their clock times',
    )
    expect(
      api.requests.filter(({ method }) => method === 'PATCH'),
    ).toHaveLength(1)
  })

  it('deletes at the new version on a second try after a conflict', async () => {
    let refused = false
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => json({ trips: [trip] }),
      'GET /trips/trip-river': () =>
        json({
          trip: refused ? { ...trip, version: 2 } : trip,
          entries: [market, lunch],
        }),
      'DELETE /trips/trip-river': () => {
        if (refused) return json({ changeId: 'c-delete' })
        refused = true
        return failure('edit_conflict', 409)
      },
    })
    const user = userEvent.setup()
    renderRoute('/trips/trip-river/edit')
    await user.click(
      await screen.findByRole('button', { name: 'Delete this trip' }),
    )
    const confirm = await screen.findByRole('alertdialog')
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await within(confirm).findByRole('alert')

    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))

    await screen.findByRole('button', { name: 'Undo' })
    expect(
      api.requests.filter(({ method }) => method === 'DELETE').at(-1)?.body,
    ).toEqual({ version: 2 })
  })

  it('shows the refusal under the dates when they would strand entries', async () => {
    editRoutes(() => failure('entries_outside_range', 409))
    const user = userEvent.setup()
    renderRoute('/trips/trip-river/edit')

    await user.click(await screen.findByRole('button', { name: /^From/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Trip dates' })
    await user.click(within(sheet).getByRole('button', { name: '16' }))
    await user.click(within(sheet).getByRole('button', { name: '18' }))
    await user.click(within(sheet).getByRole('button', { name: 'Done' }))
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /^From/ }),
      ).toHaveAccessibleDescription(
        'Some activities fall outside these dates. Move or delete them first.',
      ),
    )
    expect(screen.getByRole('heading', { name: 'Edit trip' })).toBeVisible()
  })

  it('warns with the entry count before a zone change shifts them', async () => {
    const api = editRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/trip-river/edit')

    await user.click(
      await screen.findByRole('button', { name: /^Destination time zone/ }),
    )
    const zones = await screen.findByRole('dialog', {
      name: 'Destination time zone',
    })
    await user.type(within(zones).getByRole('searchbox'), 'Tokyo')
    await user.click(within(zones).getByRole('radio', { name: /Tokyo/ }))
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    const warning = await screen.findByRole('alertdialog')
    expect(warning).toHaveTextContent(
      '2 activities keep their clock times in the new time zone',
    )
    expect(api.requests.some(({ method }) => method === 'PATCH')).toBe(false)
    await user.click(
      within(warning).getByRole('button', { name: 'Save anyway' }),
    )
    await screen.findByRole('button', { name: 'Undo' })
    expect(api.requests.find(({ method }) => method === 'PATCH')?.body).toEqual(
      expect.objectContaining({ timeZone: 'Asia/Tokyo' }),
    )
  })

  it('deletes after a confirm naming the trip and its entries, and undoes in one step', async () => {
    const api = editRoutes()
    const user = userEvent.setup()
    renderRoute('/trips/trip-river/edit')

    await user.click(
      await screen.findByRole('button', { name: 'Delete this trip' }),
    )
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Delete “Trip to Sông Mây”?',
    })
    expect(confirm).toHaveTextContent('Its 2 activities go with it.')
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await user.click(await screen.findByRole('button', { name: 'Undo' }))

    await waitFor(() =>
      expect(
        api.requests.filter(({ path }) => path.endsWith('/undo')),
      ).toHaveLength(1),
    )
    expect(
      api.requests.find(({ method }) => method === 'DELETE')?.body,
    ).toEqual({ version: 1 })
  })
})
