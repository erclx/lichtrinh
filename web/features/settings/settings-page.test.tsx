import '@/i18n/setup'

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { lastUserKey } from '@/session/provider'
import { aUser, fakeApi, json, offline } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

function renderSettings() {
  return renderRoute('/settings').router
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SettingsPage', () => {
  it('opens on a card naming the person, their username, and role in words', async () => {
    fakeApi({
      'GET /auth/me': () =>
        json(
          aUser({
            username: 'traveler',
            displayName: 'Du khách',
            role: 'member',
            canChat: true,
          }),
        ),
    })

    renderSettings()

    const main = await screen.findByRole('main')
    expect(await within(main).findByText('Du khách')).toBeVisible()
    expect(screen.getByText('Username: traveler · Family')).toBeVisible()
    expect(screen.queryByText(/can chat/)).not.toBeInTheDocument()
  })

  it('drops the username from the card offline', async () => {
    localStorage.setItem(
      lastUserKey,
      JSON.stringify({
        id: 'user-traveler',
        displayName: 'Du khách',
        role: 'member',
        canChat: false,
        language: 'en',
      }),
    )
    fakeApi({ 'GET /auth/me': offline })

    renderSettings()

    const main = await screen.findByRole('main')
    expect(await within(main).findByText('Du khách')).toBeVisible()
    expect(within(main).getByText('Family')).toBeVisible()
    expect(screen.queryByText(/Username/)).not.toBeInTheDocument()
  })

  it('signs out to the sign-in card', async () => {
    const user = userEvent.setup()
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'POST /auth/sign-out': () => new Response(null, { status: 204 }),
    })
    const router = renderSettings()

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument()
    expect(api.requests.at(-1)?.path).toBe('/auth/sign-out')
    expect(router.state.location.pathname).toBe('/')
  })

  it('stays signed in with a message when sign-out cannot reach the API', async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /auth/me': () => json(aUser()),
      'POST /auth/sign-out': offline,
    })
    renderSettings()

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't connect")
    expect(
      screen.getByRole('heading', { name: 'Settings' }),
    ).toBeInTheDocument()
  })

  describe('groups', () => {
    function stubDesktop(desktop: boolean) {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: desktop && query === '(min-width: 1024px)',
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }))
    }

    it('holds language, appearance, and install under Preferences', async () => {
      fakeApi({ 'GET /auth/me': () => json(aUser()) })

      renderSettings()
      const group = await screen.findByRole('region', { name: 'Preferences' })

      expect(within(group).getByText('Language')).toBeVisible()
      expect(
        within(group).getByRole('group', { name: 'Appearance' }),
      ).toBeVisible()
      expect(
        within(group).getByRole('link', { name: 'Add to home screen' }),
      ).toHaveAttribute('href', '/settings/install')
    })

    it('gives the admin an Admin group below 1024 wide', async () => {
      stubDesktop(false)
      fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'admin' })) })

      renderSettings()
      const main = await screen.findByRole('main')
      const group = await within(main).findByRole('region', { name: 'Admin' })

      expect(
        within(group)
          .getAllByRole('link')
          .map((link) => link.getAttribute('href')),
      ).toEqual(['/admin/accounts', '/admin/rates', '/admin/assistant'])
    })

    it('leaves the Admin group to the sidebar from 1024 wide', async () => {
      stubDesktop(true)
      fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'admin' })) })

      renderSettings()
      await screen.findByRole('region', { name: 'Preferences' })

      expect(
        screen.queryByRole('region', { name: 'Admin' }),
      ).not.toBeInTheDocument()
    })

    it('gives a member no Admin group', async () => {
      stubDesktop(false)
      fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'member' })) })

      renderSettings()
      await screen.findByRole('region', { name: 'Preferences' })

      expect(
        screen.queryByRole('region', { name: 'Admin' }),
      ).not.toBeInTheDocument()
    })

    it('puts Sign out last, outside every group', async () => {
      stubDesktop(false)
      fakeApi({ 'GET /auth/me': () => json(aUser({ role: 'admin' })) })

      renderSettings()
      const main = await screen.findByRole('main')
      const admin = await within(main).findByRole('region', { name: 'Admin' })
      const signOut = within(main).getByRole('button', { name: 'Sign out' })

      expect(
        admin.compareDocumentPosition(signOut) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(admin).not.toContainElement(signOut)
    })
  })

  it('saves a language press to the account', async () => {
    const user = userEvent.setup()
    const api = fakeApi({
      'GET /auth/me': () => json(aUser()),
      'PATCH /auth/me': () => json(aUser({ language: 'vi' })),
    })
    renderSettings()
    await screen.findByRole('heading', { name: 'Settings' })

    const [toggle] = screen.getAllByRole('button', { name: 'VI Tiếng Việt' })
    await user.click(toggle)

    expect(api.requests.at(-1)).toMatchObject({
      method: 'PATCH',
      body: { language: 'vi' },
    })
  })

  describe('Appearance', () => {
    afterEach(() => {
      delete document.documentElement.dataset.theme
    })

    it('marks Auto pressed when nothing is stored', async () => {
      fakeApi({ 'GET /auth/me': () => json(aUser()) })

      renderSettings()
      const group = await screen.findByRole('group', { name: 'Appearance' })

      expect(
        within(group).getByRole('button', { name: 'Auto' }),
      ).toHaveAttribute('aria-pressed', 'true')
    })

    it('themes the page dark on Dark and remembers it on the device', async () => {
      const user = userEvent.setup()
      const api = fakeApi({ 'GET /auth/me': () => json(aUser()) })
      renderSettings()
      const group = await screen.findByRole('group', { name: 'Appearance' })

      await user.click(within(group).getByRole('button', { name: 'Dark' }))

      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(localStorage.getItem('lichtrinh.theme')).toBe('dark')
      expect(
        within(group).getByRole('button', { name: 'Dark' }),
      ).toHaveAttribute('aria-pressed', 'true')
      // The choice stays on the device, so the page sends no write.
      expect(
        api.requests.filter((request) => request.method !== 'GET'),
      ).toEqual([])
    })

    it('opens on the choice the device remembers', async () => {
      localStorage.setItem('lichtrinh.theme', 'light')
      fakeApi({ 'GET /auth/me': () => json(aUser()) })

      renderSettings()
      const group = await screen.findByRole('group', { name: 'Appearance' })

      expect(
        within(group).getByRole('button', { name: 'Light' }),
      ).toHaveAttribute('aria-pressed', 'true')
    })
  })
})
