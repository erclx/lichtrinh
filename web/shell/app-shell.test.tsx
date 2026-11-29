import '@/i18n/setup'

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { apiFetch } from '@/lib/api'
import { lastUserKey } from '@/session/provider'
import { pageWidthOf } from '@/shell/page-width'
import { aTrip } from '@/test/calendar'
import { aUser, failure, fakeApi, json, offline } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

// The calendar pages read through the query cache, so the shell renders
// inside every provider `app.tsx` mounts.
function renderAt(path: string) {
  return renderRoute(path).router
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the shell by role', () => {
  it('gives the admin an Accounts entry', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'admin' })) })

    renderAt('/')

    expect(
      (await screen.findAllByRole('link', { name: 'Accounts' })).length,
    ).toBeGreaterThan(0)
  })

  it('gives a member no Accounts entry', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'member' })) })

    renderAt('/')
    await screen.findByRole('heading', { name: 'Today' })

    expect(screen.queryAllByRole('link', { name: 'Accounts' })).toHaveLength(0)
  })

  it('shows a member the not-found page at the accounts path', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'member' })) })

    renderAt('/admin/accounts')

    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
  })

  it('shows the admin the not-found page at the bare admin path', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'admin' })) })

    renderAt('/admin')

    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
  })

  it('marks the current destination', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser()) })

    renderAt('/trips')
    await screen.findByRole('heading', { name: 'Trips' })

    const marks = screen
      .getAllByRole('link', { name: 'Trips' })
      .map((link) => link.getAttribute('aria-current'))
    expect(new Set(marks)).toEqual(new Set(['page']))
  })

  it('ends the sidebar on the account, reaching Settings', async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /auth/me': () =>
        json(aUser({ role: 'member', displayName: 'Thành viên' })),
    })
    const router = renderAt('/')
    const [sidebar] = await screen.findAllByRole('navigation')

    await user.click(
      within(sidebar).getByRole('button', {
        name: 'Thành viên, account menu',
      }),
    )
    await user.click(await screen.findByRole('menuitem', { name: 'Settings' }))

    expect(router.state.location.pathname).toBe('/settings')
  })

  it('mounts no bar across the top of the page', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser()) })

    renderAt('/')
    await screen.findByRole('heading', { name: 'Today' })

    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })
})

// Invented trips a week apart, so the soonest comes first in the sidebar.
function weeklyTrips(count: number) {
  return Array.from({ length: count }, (_, index) =>
    aTrip({
      id: `trip-${index + 1}`,
      name: `Invented trip ${index + 1}`,
      startsOn: `2031-0${index + 1}-01`,
      endsOn: `2031-0${index + 1}-05`,
    }),
  )
}

describe('the sidebar groups', () => {
  it('lists the trips under Trips, soonest first', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => json({ trips: weeklyTrips(2).reverse() }),
    })

    renderAt('/calendar')
    const [sidebar] = await screen.findAllByRole('navigation')
    const list = await within(sidebar).findByRole('list')

    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Invented trip 1', 'Invented trip 2'])
  })

  it('stops at five trips and links the rest from an All trips row', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => json({ trips: weeklyTrips(7) }),
    })

    renderAt('/calendar')
    const [sidebar] = await screen.findAllByRole('navigation')
    const list = await within(sidebar).findByRole('list')

    expect(within(list).getAllByRole('link')).toHaveLength(6)
    expect(
      within(list).getByRole('link', { name: 'All trips (7)' }),
    ).toHaveAttribute('href', '/trips')
  })

  it('lights the trip and Trips together on a trip page', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => json({ trips: weeklyTrips(2) }),
    })

    renderAt('/trips/trip-2')
    const [sidebar] = await screen.findAllByRole('navigation')

    expect(
      await within(sidebar).findByRole('link', { name: 'Invented trip 2' }),
    ).toHaveAttribute('aria-current', 'page')
    expect(
      within(sidebar).getByRole('link', { name: 'Trips' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('gives the admin an Admin group of Accounts, Rates, and Assistant', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'admin' })) })

    renderAt('/')
    const [sidebar] = await screen.findAllByRole('navigation')
    const group = await within(sidebar).findByRole('group', { name: 'Admin' })

    expect(
      within(group)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Accounts', 'Exchange rates', 'Assistant'])
  })

  it('gives a member no Admin group', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'member' })) })

    renderAt('/')
    await screen.findByRole('heading', { name: 'Today' })

    expect(
      screen.queryByRole('group', { name: 'Admin' }),
    ).not.toBeInTheDocument()
  })

  it('keeps the admin pages off the rail and the tabs', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'admin' })) })

    renderAt('/')
    const [, rail, tabs] = await screen.findAllByRole('navigation')

    expect(within(rail).queryByRole('link', { name: 'Accounts' })).toBeNull()
    expect(within(tabs).queryByRole('link', { name: 'Accounts' })).toBeNull()
  })
})

describe('the page width', () => {
  it.each([
    ['/calendar', 'grid'],
    ['/trips', 'grid'],
    ['/trips/trip-1/budget', 'grid'],
    ['/', 'read'],
    ['/trips/trip-1', 'read'],
    ['/settings', 'read'],
    ['/admin/accounts', 'read'],
  ] as const)('gives %s the %s width', (path, kind) => {
    expect(pageWidthOf(path)).toBe(kind)
  })
})

describe('the desktop nav toggle', () => {
  it('hides the nav and offers it back beside the page', async () => {
    const user = userEvent.setup()
    fakeApi({ 'GET /auth/me': () => json(aUser()) })
    renderAt('/')

    await user.click(
      await screen.findByRole('button', { name: 'Hide sidebar' }),
    )

    expect(screen.getByRole('button', { name: 'Show sidebar' })).toHaveFocus()
    expect(
      screen.queryByRole('button', { name: 'Hide sidebar' }),
    ).not.toBeInTheDocument()
  })

  it('puts the hide icon before the first place in the menu', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser()) })
    renderAt('/')

    const hide = await screen.findByRole('button', { name: 'Hide sidebar' })
    const first = screen.getAllByRole('link', { name: 'Today' })[0]
    expect(
      hide.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('returns focus to the hide icon after showing the menu again', async () => {
    const user = userEvent.setup()
    fakeApi({ 'GET /auth/me': () => json(aUser()) })
    renderAt('/')

    await user.click(
      await screen.findByRole('button', { name: 'Hide sidebar' }),
    )
    await user.click(screen.getByRole('button', { name: 'Show sidebar' }))

    expect(screen.getByRole('button', { name: 'Hide sidebar' })).toHaveFocus()
  })

  it('restores a hidden nav from storage', async () => {
    localStorage.setItem('lichtrinh.navHidden', 'true')
    fakeApi({ 'GET /auth/me': () => json(aUser()) })

    renderAt('/')

    expect(
      await screen.findByRole('button', { name: 'Show sidebar' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Hide sidebar' }),
    ).not.toBeInTheDocument()
  })
})

describe('the sidebar width', () => {
  it('opens at the default width with nothing stored', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser()) })

    renderAt('/')

    expect(
      await screen.findByRole('separator', { name: 'Resize sidebar' }),
    ).toHaveAttribute('aria-valuenow', '200')
  })

  it('restores a stored width', async () => {
    localStorage.setItem('lichtrinh.navWidth', '96')
    fakeApi({ 'GET /auth/me': () => json(aUser()) })

    renderAt('/')

    expect(
      await screen.findByRole('separator', { name: 'Resize sidebar' }),
    ).toHaveAttribute('aria-valuenow', '96')
  })

  it('keeps a width the keyboard set for the next visit', async () => {
    const user = userEvent.setup()
    fakeApi({ 'GET /auth/me': () => json(aUser()) })
    renderAt('/')

    ;(await screen.findByRole('separator', { name: 'Resize sidebar' })).focus()
    await user.keyboard('{ArrowRight}')

    expect(localStorage.getItem('lichtrinh.navWidth')).toBe('216')
  })

  it('keeps a stored width through a hide and show', async () => {
    const user = userEvent.setup()
    localStorage.setItem('lichtrinh.navWidth', '96')
    fakeApi({ 'GET /auth/me': () => json(aUser()) })
    renderAt('/')

    await user.click(
      await screen.findByRole('button', { name: 'Hide sidebar' }),
    )
    expect(
      screen.queryByRole('separator', { name: 'Resize sidebar' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show sidebar' }))

    expect(
      screen.getByRole('separator', { name: 'Resize sidebar' }),
    ).toHaveAttribute('aria-valuenow', '96')
  })

  it('opens at the default width when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    fakeApi({ 'GET /auth/me': () => json(aUser()) })

    renderAt('/')

    expect(
      await screen.findByRole('separator', { name: 'Resize sidebar' }),
    ).toHaveAttribute('aria-valuenow', '200')
  })
})

describe('the session gate', () => {
  it('shows the sign-in card and no shell when signed out', async () => {
    fakeApi({ 'GET /auth/me': () => failure('unauthenticated', 401) })

    renderAt('/admin/accounts')

    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('lands on the path asked for after signing in', async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /auth/me': () => failure('unauthenticated', 401),
      'POST /auth/sign-in': () => json(aUser()),
    })
    const router = renderAt('/calendar')

    await user.type(await screen.findByLabelText('Username'), 'member')
    await user.type(screen.getByLabelText('Password'), 'abcdefghjkmn')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      await screen.findByRole('heading', { name: 'Calendar' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/calendar')
  })

  it('returns to the sign-in card on a 401 and keeps the path', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => failure('unauthenticated', 401),
    })
    const router = renderAt('/trips')
    await screen.findByRole('heading', { name: 'Trips' })

    await apiFetch('/trips').catch(() => {})

    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/trips')
  })

  it('offers a retry rather than the sign-in card when unreachable', async () => {
    fakeApi({ 'GET /auth/me': offline })

    renderAt('/')

    expect(
      await screen.findByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sign in' }),
    ).not.toBeInTheDocument()
  })
})

describe('the shell offline', () => {
  it('opens the remembered person on the shell with the offline card', async () => {
    localStorage.setItem(
      lastUserKey,
      JSON.stringify({
        id: 'user-member',
        displayName: 'Thành viên',
        role: 'member',
        canChat: false,
        language: null,
      }),
    )
    fakeApi({ 'GET /auth/me': offline, 'GET /trips': offline })

    renderAt('/trips')

    expect(await screen.findByText('No connection')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Trips' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument()
  })

  it('shows no offline card while the API answers', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'GET /trips': () => json([]),
    })

    renderAt('/trips')
    await screen.findByRole('heading', { name: 'Trips' })

    expect(screen.queryByText('No connection')).not.toBeInTheDocument()
  })
})
