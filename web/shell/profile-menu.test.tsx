import '@/i18n/setup'

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from 'i18next'

import { applyLanguage } from '@/i18n/setup'
import { lastUserKey } from '@/session/provider'
import { aUser, fakeApi, json, offline } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

const traveler = aUser({
  id: 'user-traveler',
  username: 'traveler',
  displayName: 'Du khách',
  role: 'member',
  canChat: true,
  language: 'en',
})

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function openMenu() {
  const user = userEvent.setup()
  await user.click(
    await screen.findByRole('button', { name: 'Du khách, account menu' }),
  )
  return { user, menu: await screen.findByRole('menu') }
}

describe('the profile menu', () => {
  it('names the person with their username and role', async () => {
    fakeApi({ 'GET /auth/me': () => json(traveler) })
    renderRoute('/')

    const { menu } = await openMenu()

    expect(within(menu).getByText('Du khách')).toBeVisible()
    expect(within(menu).getByText('traveler · Family')).toBeVisible()
  })

  it('reaches Settings', async () => {
    fakeApi({ 'GET /auth/me': () => json(traveler) })
    const { router } = renderRoute('/')

    const { user, menu } = await openMenu()
    await user.click(within(menu).getByRole('menuitem', { name: 'Settings' }))

    expect(
      await screen.findByRole('heading', { name: 'Settings' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/settings')
  })

  it('switches to the other language and saves it to the account', async () => {
    const api = fakeApi({
      'GET /auth/me': () => json(traveler),
      'PATCH /auth/me': () => json({ ...traveler, language: 'vi' }),
    })
    renderRoute('/')

    const { user, menu } = await openMenu()
    await user.click(
      within(menu).getByRole('menuitem', { name: 'Language: English' }),
    )

    expect(i18n.language).toBe('vi')
    expect(api.requests.at(-1)).toMatchObject({
      method: 'PATCH',
      path: '/auth/me',
      body: { language: 'vi' },
    })
  })

  it('signs out to the sign-in card', async () => {
    const api = fakeApi({
      'GET /auth/me': () => json(traveler),
      'POST /auth/sign-out': () => new Response(null, { status: 204 }),
    })
    renderRoute('/')

    const { user, menu } = await openMenu()
    await user.click(within(menu).getByRole('menuitem', { name: 'Sign out' }))

    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument()
    expect(api.requests.at(-1)?.path).toBe('/auth/sign-out')
  })

  it('closes on Escape with focus back on the initial', async () => {
    fakeApi({ 'GET /auth/me': () => json(traveler) })
    renderRoute('/')

    const { user } = await openMenu()
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Du khách, account menu' }),
    ).toHaveFocus()
  })

  it('opens offline with no username and says sign-out needs a connection', async () => {
    localStorage.setItem(
      lastUserKey,
      JSON.stringify({
        id: traveler.id,
        displayName: traveler.displayName,
        role: traveler.role,
        canChat: traveler.canChat,
        language: traveler.language,
      }),
    )
    fakeApi({ 'GET /auth/me': offline, 'POST /auth/sign-out': offline })
    renderRoute('/')

    const { user, menu } = await openMenu()

    expect(within(menu).getByText('Family')).toBeVisible()
    expect(within(menu).queryByText(/traveler/)).not.toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: 'Sign out' }))
    expect(await within(menu).findByRole('alert')).toHaveTextContent(
      "Can't connect",
    )
  })
})
