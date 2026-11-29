import '@/i18n/setup'

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { historyDepth } from '@/hooks/use-leave'
import { applyLanguage } from '@/i18n/setup'
import { aUser, failure, fakeApi, json, offline } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

const admin = aUser({
  id: 'user-admin',
  username: 'admin',
  displayName: 'Admin',
  role: 'admin',
  language: 'en',
})
const traveler = aUser({
  id: 'user-traveler',
  username: 'traveler',
  displayName: 'Du khách',
  canChat: true,
  language: 'vi',
})

function renderEdit(id: string) {
  return renderRoute(`/admin/accounts/${id}`).router
}

function listed() {
  return {
    'GET /auth/me': () => json(admin),
    'GET /admin/users': () => json({ users: [admin, traveler] }),
  }
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('EditAccountPage', () => {
  it('prefills the account and shows its username read-only', async () => {
    fakeApi(listed())

    renderEdit('user-traveler')

    expect(await screen.findByLabelText('Display name')).toHaveValue('Du khách')
    expect(screen.getByText('traveler')).toBeInTheDocument()
    expect(screen.queryByLabelText('Username')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Family' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'On' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('sends only the fields that changed and returns to the list', async () => {
    const user = userEvent.setup()
    const api = fakeApi({
      ...listed(),
      'PATCH /admin/users/user-traveler': () =>
        json({ user: { ...traveler, canChat: false } }),
    })
    const router = renderEdit('user-traveler')

    await user.click(await screen.findByRole('button', { name: 'Off' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('heading', { name: 'Accounts' })
    expect(router.state.location.pathname).toBe('/admin/accounts')
    expect(api.requests.find(({ method }) => method === 'PATCH')?.body).toEqual(
      { canChat: false },
    )
  })

  it('steps back to the list it opened from, leaving the list in history once', async () => {
    const user = userEvent.setup()
    fakeApi({
      ...listed(),
      'PATCH /admin/users/user-traveler': () =>
        json({ user: { ...traveler, canChat: false } }),
    })
    const { router } = renderRoute('/admin/accounts', { browser: true })
    await user.click(await screen.findByRole('link', { name: 'Edit Du khách' }))

    await user.click(await screen.findByRole('button', { name: 'Off' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('heading', { name: 'Accounts' })
    expect(router.state.location.pathname).toBe('/admin/accounts')
    expect(historyDepth()).toBe(0)
  })

  it('returns to the list unsent when nothing changed', async () => {
    const user = userEvent.setup()
    const api = fakeApi(listed())
    const router = renderEdit('user-traveler')

    await user.click(await screen.findByRole('button', { name: 'Save' }))

    await screen.findByRole('heading', { name: 'Accounts' })
    expect(router.state.location.pathname).toBe('/admin/accounts')
    expect(api.requests.some(({ method }) => method === 'PATCH')).toBe(false)
  })

  it('refuses an empty display name unsent', async () => {
    const user = userEvent.setup()
    const api = fakeApi(listed())
    renderEdit('user-traveler')

    await user.clear(await screen.findByLabelText('Display name'))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Enter a display name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Display name')).toHaveFocus()
    expect(api.requests.some(({ method }) => method === 'PATCH')).toBe(false)
  })

  it('shows last_admin under Role and keeps the form', async () => {
    const user = userEvent.setup()
    const otherAdmin = aUser({
      id: 'user-other',
      username: 'other',
      displayName: 'Quản trị khác',
      role: 'admin',
    })
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [admin, otherAdmin] }),
      'PATCH /admin/users/user-other': () => failure('last_admin', 409),
    })
    const router = renderEdit('user-other')

    await user.click(await screen.findByRole('button', { name: 'Family' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByText(/Keep at least one admin/),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/accounts/user-other')
    expect(screen.getByRole('button', { name: 'Family' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('says the connection failed and keeps the form', async () => {
    const user = userEvent.setup()
    fakeApi({ ...listed(), 'PATCH /admin/users/user-traveler': offline })
    renderEdit('user-traveler')

    await user.click(await screen.findByRole('button', { name: 'English' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Can't connect. Check the internet and try again.",
    )
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('sends no language for an account that never picked one', async () => {
    const user = userEvent.setup()
    const unset = aUser({ id: 'user-unset', displayName: 'Họ hàng' })
    const api = fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [admin, unset] }),
      'PATCH /admin/users/user-unset': () =>
        json({ user: { ...unset, canChat: true } }),
    })
    renderEdit('user-unset')

    await user.click(await screen.findByRole('button', { name: 'On' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('heading', { name: 'Accounts' })
    expect(api.requests.find(({ method }) => method === 'PATCH')?.body).toEqual(
      { canChat: true },
    )
  })

  it('renders the not-found page for an id no account holds', async () => {
    fakeApi(listed())

    renderEdit('no-such-account')

    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Display name')).not.toBeInTheDocument()
  })

  it('says an admin always chats and sends no chat change on save', async () => {
    const user = userEvent.setup()
    const api = fakeApi({
      ...listed(),
      'PATCH /admin/users/user-admin': () =>
        json({ user: { ...admin, displayName: 'Quản trị' } }),
    })
    renderEdit('user-admin')

    await user.clear(await screen.findByLabelText('Display name'))
    await user.type(screen.getByLabelText('Display name'), 'Quản trị')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('heading', { name: 'Accounts' })
    expect(api.requests.find(({ method }) => method === 'PATCH')?.body).toEqual(
      { displayName: 'Quản trị' },
    )
  })

  it('hides the chat choice for an admin account', async () => {
    fakeApi(listed())

    renderEdit('user-admin')

    expect(
      await screen.findByText('An admin can always chat with the assistant.'),
    ).toBeVisible()
    expect(screen.queryByRole('button', { name: 'On' })).not.toBeInTheDocument()
  })

  // The list reads an admin as chatting, so a demotion sends the shown choice.
  it('sends the shown chat choice with a demotion', async () => {
    const user = userEvent.setup()
    const otherAdmin = aUser({
      id: 'user-other',
      username: 'other',
      displayName: 'Quản trị khác',
      role: 'admin',
      canChat: true,
    })
    const api = fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [admin, otherAdmin] }),
      'PATCH /admin/users/user-other': () =>
        json({ user: { ...otherAdmin, role: 'member' } }),
    })
    renderEdit('user-other')

    await user.click(await screen.findByRole('button', { name: 'Family' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('heading', { name: 'Accounts' })
    expect(api.requests.find(({ method }) => method === 'PATCH')?.body).toEqual(
      { role: 'member', canChat: true },
    )
  })

  it('shows the admin their own role as fixed text', async () => {
    fakeApi(listed())

    renderEdit('user-admin')

    expect(await screen.findByLabelText('Display name')).toHaveValue('Admin')
    expect(screen.getByText("You can't change your own role.")).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Family' }),
    ).not.toBeInTheDocument()
  })
})

describe('the account’s actions', () => {
  it('offers Reset password and no Sign out on another account', async () => {
    fakeApi(listed())

    renderEdit('user-traveler')

    expect(
      await screen.findByRole('button', { name: 'Reset password' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sign out' }),
    ).not.toBeInTheDocument()
  })

  it('offers Sign out and no Reset password on the admin’s own account', async () => {
    fakeApi(listed())

    renderEdit('user-admin')

    expect(
      await screen.findByRole('button', { name: 'Sign out' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Reset password' }),
    ).not.toBeInTheDocument()
  })

  it('signs out from the own account to the sign-in card', async () => {
    const user = userEvent.setup()
    const api = fakeApi({
      ...listed(),
      'POST /auth/sign-out': () => new Response(null, { status: 204 }),
    })
    const router = renderEdit('user-admin')

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(
      await screen.findByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument()
    expect(api.requests.at(-1)?.path).toBe('/auth/sign-out')
    expect(router.state.location.pathname).toBe('/')
  })

  it('stays with a message when sign-out cannot reach the API', async () => {
    const user = userEvent.setup()
    fakeApi({ ...listed(), 'POST /auth/sign-out': offline })
    renderEdit('user-admin')

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't connect")
    expect(screen.getByLabelText('Display name')).toBeVisible()
  })

  it('asks before a reset, naming the person and the sign-out', async () => {
    const user = userEvent.setup()
    const api = fakeApi(listed())
    renderEdit('user-traveler')

    await user.click(
      await screen.findByRole('button', { name: 'Reset password' }),
    )

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent("Reset Du khách's password?")
    expect(dialog).toHaveTextContent('signed out on every device')
    expect(api.requests.some(({ method }) => method === 'POST')).toBe(false)
  })

  it('sends nothing when the admin cancels the reset', async () => {
    const user = userEvent.setup()
    const api = fakeApi(listed())
    renderEdit('user-traveler')
    await user.click(
      await screen.findByRole('button', { name: 'Reset password' }),
    )

    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(api.requests.some(({ method }) => method === 'POST')).toBe(false)
  })

  it('shows the new password once, then returns to the account on Done', async () => {
    const user = userEvent.setup()
    const api = fakeApi({
      ...listed(),
      'POST /admin/users/user-traveler/password': () =>
        json({ password: 'nevasturbeka' }),
    })
    renderEdit('user-traveler')
    await user.click(
      await screen.findByRole('button', { name: 'Reset password' }),
    )

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Reset password',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Send this password to Du khách',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('stur')).toBeInTheDocument()
    expect(api.requests.at(-1)?.path).toBe(
      '/admin/users/user-traveler/password',
    )
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByText('stur')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Edit account' }),
    ).toBeInTheDocument()
  })

  it('keeps the confirm open with a message when the reset fails', async () => {
    const user = userEvent.setup()
    fakeApi({
      ...listed(),
      'POST /admin/users/user-traveler/password': () =>
        failure('internal_error', 500),
    })
    renderEdit('user-traveler')
    await user.click(
      await screen.findByRole('button', { name: 'Reset password' }),
    )

    const dialog = await screen.findByRole('alertdialog')
    await user.click(
      within(dialog).getByRole('button', { name: 'Reset password' }),
    )

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Something went wrong',
    )
  })
})
