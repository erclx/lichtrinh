import '@/i18n/setup'

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { aChat } from '@/test/chat'
import { aUser, fakeApi, json } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

type Routes = Parameters<typeof fakeApi>[0]

const field = 'Message or talk to the assistant…'

function travelerApi(routes: Routes = {}) {
  return fakeApi({
    'GET /auth/me': () => json(aUser({ canChat: true })),
    'GET /trips': () => json({ trips: [] }),
    'GET /assistant/status': () =>
      json({
        online: true,
        lastAnsweredAt: null,
        model: 'lichtrinh-assistant',
      }),
    'POST /assistant/warm': () => new Response(null, { status: 202 }),
    'GET /settings': () => json({ contactName: null }),
    ...routes,
  })
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the chat page', () => {
  it('opens a chat whose close returns to the screen it came from', async () => {
    const user = userEvent.setup()
    travelerApi({
      'GET /chats': () => json({ chats: [aChat()] }),
      'GET /chats/chat-today': () => json({ chat: aChat(), messages: [] }),
    })
    const { router } = renderRoute('/calendar')
    await user.click(await screen.findByRole('button', { name: field }))
    await screen.findByRole('heading', { level: 1, name: 'Plan for today' })

    await user.click(screen.getByRole('button', { name: 'Close the chat' }))

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/calendar'),
    )
  })

  it('closes to the screen it came from after a reload on the chat', async () => {
    const user = userEvent.setup()
    travelerApi({
      'GET /chats/chat-today': () => json({ chat: aChat(), messages: [] }),
    })
    const { router } = renderRoute('/chats/chat-today', {
      state: { from: '/calendar' },
    })

    await user.click(
      await screen.findByRole('button', { name: 'Close the chat' }),
    )

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/calendar'),
    )
  })

  it('closes a chat reached by its address to Today', async () => {
    const user = userEvent.setup()
    travelerApi({
      'GET /chats/chat-today': () => json({ chat: aChat(), messages: [] }),
    })
    const { router } = renderRoute('/chats/chat-today')

    await user.click(
      await screen.findByRole('button', { name: 'Close the chat' }),
    )

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('goes back to all chats from the chat', async () => {
    travelerApi({
      'GET /chats/chat-today': () => json({ chat: aChat(), messages: [] }),
    })

    renderRoute('/chats/chat-today')

    expect(
      await screen.findByRole('link', { name: 'All chats' }),
    ).toHaveAttribute('href', '/chats')
  })
})
