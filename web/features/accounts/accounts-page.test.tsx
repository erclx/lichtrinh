import '@/i18n/setup'

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { aUser, fakeApi, json, offline } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

const admin = aUser({
  id: 'user-admin',
  username: 'admin',
  displayName: 'Admin',
  role: 'admin',
})
const traveler = aUser({
  id: 'user-traveler',
  username: 'traveler',
  displayName: 'Du khách',
  canChat: true,
})
const cousin = aUser({
  id: 'user-cousin',
  username: 'family',
  displayName: 'Gia đình',
})

function renderAccounts() {
  return renderRoute('/admin/accounts').router
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AccountsPage', () => {
  it('lists each account with its role and chat access', async () => {
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [admin, traveler, cousin] }),
    })

    renderAccounts()

    const row = (await screen.findByText('Du khách')).closest('li')
    expect(row).toHaveTextContent('Family · can chat')
    expect(screen.getByText('Gia đình').closest('li')).toHaveTextContent(
      'Family',
    )
  })

  it('ends each row in a chevron to its page, with no action of its own', async () => {
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [admin, traveler] }),
    })

    renderAccounts()

    const own = (await screen.findByText('Admin · you')).closest('li')
    const other = screen.getByText('Du khách').closest('li')
    if (own === null || other === null) throw new Error('A row is missing')
    expect(within(own).queryAllByRole('button')).toEqual([])
    expect(within(other).queryAllByRole('button')).toEqual([])
    expect(within(other).getByRole('link')).toHaveAccessibleName(
      'Edit Du khách',
    )
  })

  it('offers New account once, in the title row', async () => {
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [admin, traveler] }),
    })

    renderAccounts()

    await screen.findByText('Du khách')
    expect(screen.getAllByRole('link', { name: 'New account' })).toHaveLength(1)
  })

  it('shows the loading line while the list is on its way', async () => {
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => new Promise<Response>(() => {}),
    })

    renderAccounts()

    expect(await screen.findByText('Loading accounts…')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Download backup' }),
    ).not.toBeInTheDocument()
  })

  it.each([
    ['the list is ready', () => json({ users: [admin, traveler] })],
    ['there are no accounts', () => json({ users: [] })],
    ['the list failed', () => offline()],
  ])('offers the backup when %s', async (_case, answer) => {
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': answer,
    })

    renderAccounts()

    expect(
      await screen.findByRole('button', { name: 'Download backup' }),
    ).toBeInTheDocument()
  })

  it('shows the empty state with a way to make the first account', async () => {
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [] }),
    })

    renderAccounts()

    expect(await screen.findByText('No accounts yet.')).toBeInTheDocument()
    expect(
      screen.getAllByRole('link', { name: 'New account' }).length,
    ).toBeGreaterThan(0)
  })

  it('offers a retry when the list fails, and loads on it', async () => {
    const user = userEvent.setup()
    let online = false
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () =>
        online ? json({ users: [admin, traveler] }) : offline(),
    })
    renderAccounts()
    await screen.findByText("Couldn't load the accounts.")

    online = true
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Du khách')).toBeInTheDocument()
  })
})

describe('opening an account', () => {
  it('opens the edit page from a row', async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [admin, traveler] }),
    })
    const router = renderAccounts()

    await user.click(await screen.findByRole('link', { name: 'Edit Du khách' }))

    expect(router.state.location.pathname).toBe('/admin/accounts/user-traveler')
  })

  it('links the admin’s own row to its edit page too', async () => {
    fakeApi({
      'GET /auth/me': () => json(admin),
      'GET /admin/users': () => json({ users: [admin, traveler] }),
    })

    renderAccounts()

    expect(
      await screen.findByRole('link', { name: 'Edit Admin' }),
    ).toHaveAttribute('href', '/admin/accounts/user-admin')
  })
})
