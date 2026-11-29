import '@/i18n/setup'

import { nowInZone, shiftClock } from '@shared/trip-time.ts'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'
import { aUser, fakeApi, json, type SeenRequest } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

const zone = 'Asia/Ho_Chi_Minh'
const today = nowInZone(new Date(), zone).date
const dayFrom = (days: number) =>
  shiftClock({ date: today, time: '00:00' }, days * 24 * 60).date

const practiceTrip = aTrip({
  id: 'trip-practice',
  name: 'Invented practice trip',
  startsOn: dayFrom(-1),
  endsOn: dayFrom(4),
  homeCurrency: 'VND',
})
const lunch = anEntry({
  id: 'entry-lunch',
  tripId: practiceTrip.id,
  title: 'Invented lunch',
  startsOn: today,
  endsOn: today,
  startTime: '23:50',
  endTime: '23:55',
})
const sharedTrip = aTrip({
  id: 'trip-shared',
  name: 'Invented family trip',
  startsOn: '2031-05-13',
  endsOn: '2031-05-20',
})
const user = aUser({ id: 'user-traveler' })

function tutorialWrites(requests: SeenRequest[]) {
  return requests
    .filter((r) => r.method === 'PATCH' && r.path === '/practice/tutorial')
    .map((r) => r.body)
}

/** The API with a shared trip, a practice trip, and the tutorial at `step`. */
function api(step: number | null, trips = [sharedTrip]) {
  return fakeApi({
    'GET /auth/me': () => json(user),
    'GET /trips': () => json({ trips }),
    'GET /practice': () => json({ trip: practiceTrip, entries: [lunch] }),
    [`GET /trips/${practiceTrip.id}`]: () =>
      json({ trip: practiceTrip, entries: [lunch] }),
    'GET /practice/tutorial': () => json({ step }),
    'PATCH /practice/tutorial': ({ body }) => json(body),
    'GET /assistant/status': () =>
      json({ online: false, voiceOnline: false, model: null }),
    [`PATCH /entries/${lunch.id}`]: () =>
      json({ entry: { ...lunch, done: true, version: 2 }, changeId: 'c-1' }),
  })
}

/** Stores practice as a reload would find it, entered from `returnTo`. */
function inPractice({ coaching }: { coaching: boolean }) {
  sessionStorage.setItem(
    'lichtrinh.practice',
    JSON.stringify({ userId: user.id, returnTo: '/settings', coaching }),
  )
}

beforeEach(async () => {
  localStorage.clear()
  sessionStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('practice mode', () => {
  it('opens Today on the practice trip under the bar from Settings', async () => {
    const { requests } = api(4)
    renderRoute('/settings')
    const open = await screen.findByRole('button', {
      name: 'Open the practice trip',
    })
    const before = requests.length

    await userEvent.click(open)

    expect(
      await screen.findByText(
        'Practice mode · changes here never touch the real plan',
      ),
    ).toBeVisible()
    expect(await screen.findByText('Invented lunch')).toBeVisible()
    const after = requests.slice(before).map((r) => r.path)
    expect(after).not.toContain('/trips')
    expect(screen.queryByText('Invented family trip')).not.toBeInTheDocument()
  })

  it('returns to the page it began on and the shared plan on Exit', async () => {
    api(4)
    inPractice({ coaching: false })
    const { router } = renderRoute('/')
    await screen.findByText('Invented lunch')

    await userEvent.click(screen.getByRole('button', { name: 'Exit' }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/settings'),
    )
    expect(screen.queryByText(/Practice mode/)).not.toBeInTheDocument()
    expect(sessionStorage.getItem('lichtrinh.practice')).toBeNull()
  })

  it('offers Reset in place of Open while practice is on', async () => {
    api(4)
    inPractice({ coaching: false })
    renderRoute('/settings')

    expect(
      await screen.findByRole('button', { name: 'Reset the practice trip' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Open the practice trip' }),
    ).not.toBeInTheDocument()
  })
})

describe('the tutorial', () => {
  it('starts over at step 1 from Replay the tutorial', async () => {
    const { requests } = api(4)
    renderRoute('/settings')

    await userEvent.click(
      await screen.findByRole('button', { name: 'Replay the tutorial' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Step 1/4 · Add by hand' }),
    ).toBeVisible()
    expect(tutorialWrites(requests)).toEqual([{ step: 0 }])
  })

  it('writes it finished and keeps practice on when skipped', async () => {
    const { requests } = api(0)
    inPractice({ coaching: true })
    renderRoute('/')

    await userEvent.click(
      await screen.findByRole('button', { name: 'Skip the tutorial' }),
    )

    expect(tutorialWrites(requests)).toEqual([{ step: 4 }])
    expect(
      screen.queryByRole('heading', { name: /Step/ }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exit' })).toBeVisible()
  })

  it('offers Next on the talk step while the assistant is off', async () => {
    const { requests } = api(2)
    inPractice({ coaching: true })
    renderRoute('/')

    expect(
      await screen.findByRole('heading', {
        name: 'Step 3/4 · The assistant is off',
      }),
    ).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))

    expect(tutorialWrites(requests)).toEqual([{ step: 3 }])
  })

  it('stands aside on the entry form, which keeps the foot for Save', async () => {
    api(0)
    inPractice({ coaching: true })
    renderRoute(`/entries/new?trip=${practiceTrip.id}&date=${today}`)

    expect(
      await screen.findByRole('heading', { name: 'Add an activity' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: /Step 1\/4/ }),
    ).not.toBeInTheDocument()
  })

  it('moves past the check step when an entry is checked off', async () => {
    const { requests } = api(3)
    inPractice({ coaching: true })
    renderRoute('/')
    await screen.findByRole('heading', {
      name: 'Step 4/4 · The clock checks it off',
    })

    await userEvent.click(
      await screen.findByRole('button', { name: /Invented lunch/ }),
    )

    await waitFor(() => expect(tutorialWrites(requests)).toEqual([{ step: 4 }]))
    expect(
      await screen.findByRole('heading', { name: 'Tutorial done' }),
    ).toBeVisible()
  })
})

describe('Today', () => {
  it('offers the tutorial to an account with trips that never opened it', async () => {
    api(null)
    renderRoute('/')

    expect(
      await screen.findByRole('heading', { name: 'Take the quick tutorial?' }),
    ).toBeVisible()
  })

  it('hides the offer for good when dismissed', async () => {
    const { requests } = api(null)
    renderRoute('/')

    await userEvent.click(
      await screen.findByRole('button', { name: 'Hide the tip' }),
    )

    expect(tutorialWrites(requests)).toEqual([{ step: 4 }])
    expect(
      screen.queryByRole('heading', { name: 'Take the quick tutorial?' }),
    ).not.toBeInTheDocument()
  })

  it('opens the tutorial by itself for an account with no trips', async () => {
    const { requests } = api(null, [])
    renderRoute('/')

    expect(
      await screen.findByRole('heading', { name: 'Step 1/4 · Add by hand' }),
    ).toBeVisible()
    expect(tutorialWrites(requests)).toEqual([{ step: 0 }])
  })

  it('leaves an account that already saw the tutorial on its empty state', async () => {
    api(2, [])
    renderRoute('/')

    expect(
      await screen.findByRole('button', {
        name: 'Try it on the practice trip',
      }),
    ).toBeVisible()
    expect(screen.queryByText(/Practice mode/)).not.toBeInTheDocument()
  })
})
