import '@/i18n/setup'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { DockedField } from '@/features/chat/talk-bar'
import {
  requestListen,
  takeListenRequest,
} from '@/features/chat/voice/listen-request'
import { applyLanguage } from '@/i18n/setup'
import { OfflineCard } from '@/offline/offline-card'
import { aTrip } from '@/test/calendar'
import { aChat } from '@/test/chat'
import { failure, fakeApi, json } from '@/test/fake-api'

/** Wide enough for the sheet, or a phone, which opens the chat's page. */
function renderBar({ roomy = false, at = '/' } = {}) {
  vi.stubGlobal('matchMedia', () => ({
    matches: roomy,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  const onOpenPanel = vi.fn()
  const page = (
    <>
      <OfflineCard />
      <DockedField
        onOpenPanel={onOpenPanel}
        fieldRef={createRef<HTMLButtonElement>()}
        admin={false}
      />
    </>
  )
  const router = createMemoryRouter(
    [
      { path: '/', element: page },
      { path: '/trips/:tripId', element: page },
      { path: '/chats/:chatId', element: null },
    ],
    { initialEntries: [at] },
  )
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { onOpenPanel, router }
}

beforeEach(async () => {
  await applyLanguage('en')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  takeListenRequest()
})

const field = 'Message or talk to the assistant…'

function aStatus(online: boolean, voice: boolean) {
  return {
    online,
    lastAnsweredAt: null,
    model: 'lichtrinh-assistant',
    voice: { online: voice, model: 'qwen3-asr-1.7b' },
  }
}

describe('DockedField', () => {
  it('opens the latest chat on a phone', async () => {
    const user = userEvent.setup()
    fakeApi({ 'GET /chats': () => json({ chats: [aChat()] }) })
    const { router } = renderBar()

    await user.click(screen.getByRole('button', { name: field }))

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/chats/chat-today'),
    )
  })

  it("opens the trip in view's chat on a phone, not the latest other one", async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /trips': () =>
        json({ trips: [aTrip(), aTrip({ id: 'trip-hills' })] }),
      'GET /chats': () =>
        json({
          chats: [
            aChat({ id: 'river-newest', updatedAt: '2031-05-15T03:00:00Z' }),
            aChat({
              id: 'hills-older',
              tripId: 'trip-hills',
              updatedAt: '2031-05-14T03:00:00Z',
            }),
          ],
        }),
    })
    const { router } = renderBar({ at: '/trips/trip-hills' })

    await user.click(screen.getByRole('button', { name: field }))

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/chats/hills-older'),
    )
    expect(router.state.location.state).toEqual({ from: '/trips/trip-hills' })
  })

  it('starts a chat bound to the trip in view when it has none', async () => {
    const user = userEvent.setup()
    const { requests } = fakeApi({
      'GET /trips': () =>
        json({ trips: [aTrip(), aTrip({ id: 'trip-hills' })] }),
      'GET /chats': () => json({ chats: [aChat()] }),
      'POST /chats': () =>
        json({ chat: aChat({ id: 'hills-new', tripId: 'trip-hills' }) }, 201),
    })
    const { router } = renderBar({ at: '/trips/trip-hills' })

    await user.click(screen.getByRole('button', { name: field }))

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/chats/hills-new'),
    )
    expect(requests.find(({ method }) => method === 'POST')?.body).toEqual({
      id: expect.any(String),
      tripId: 'trip-hills',
    })
  })

  it('opens the sheet where there is room for it', async () => {
    const user = userEvent.setup()
    fakeApi({})
    const { onOpenPanel } = renderBar({ roomy: true })

    await user.click(screen.getByRole('button', { name: field }))

    expect(onOpenPanel).toHaveBeenCalledOnce()
  })

  it('opens the chat already listening from its mic on a phone', async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /chats': () => json({ chats: [aChat()] }),
      'GET /assistant/status': () => json(aStatus(true, true)),
    })
    const { router } = renderBar()

    await user.click(
      await screen.findByRole('button', { name: 'Talk to the assistant' }),
    )

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/chats/chat-today'),
    )
    expect(takeListenRequest()).toBe(true)
  })

  it('opens the sheet listening from its mic where there is room', async () => {
    const user = userEvent.setup()
    fakeApi({ 'GET /assistant/status': () => json(aStatus(true, true)) })
    const { onOpenPanel } = renderBar({ roomy: true })

    await user.click(
      await screen.findByRole('button', { name: 'Talk to the assistant' }),
    )

    expect(onOpenPanel).toHaveBeenCalledOnce()
    expect(takeListenRequest()).toBe(true)
  })

  it('opens without listening from the field itself', async () => {
    const user = userEvent.setup()
    fakeApi({})
    renderBar({ roomy: true })

    await user.click(screen.getByRole('button', { name: field }))

    expect(takeListenRequest()).toBe(false)
  })

  it('drops its listen request when the chat fails to open', async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /chats': () => failure('network', 503),
      'GET /assistant/status': () => json(aStatus(true, true)),
    })
    renderBar()

    await user.click(
      await screen.findByRole('button', { name: 'Talk to the assistant' }),
    )
    await screen.findByRole('alert')

    expect(takeListenRequest()).toBe(false)
  })

  it('drops a standing listen request on a press of the field itself', async () => {
    const user = userEvent.setup()
    fakeApi({})
    requestListen()
    renderBar({ roomy: true })

    await user.click(screen.getByRole('button', { name: field }))

    expect(takeListenRequest()).toBe(false)
  })

  it('drops the mic while voice is off', async () => {
    const { requests } = fakeApi({
      'GET /assistant/status': () => json(aStatus(true, false)),
    })
    renderBar()

    await vi.waitFor(() =>
      expect(requests.map((one) => one.path)).toContain('/assistant/status'),
    )

    await vi.waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Talk to the assistant' }),
      ).toBeNull(),
    )
    expect(screen.getByRole('button', { name: field })).toBeInTheDocument()
  })

  it('gives way to a card saying the assistant is off and whom to ask, with no mic', async () => {
    fakeApi({
      'GET /assistant/status': () => json(aStatus(false, false)),
      'GET /settings': () => json({ contactName: 'Con gái' }),
    })
    renderBar()

    const card = await screen.findByRole('button', {
      name: /The assistant is offline/,
    })

    await vi.waitFor(() =>
      expect(card).toHaveTextContent('Ask Con gái to turn it back on.'),
    )
    expect(screen.queryByRole('button', { name: field })).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Talk to the assistant' }),
    ).toBeNull()
  })

  describe('with no connection', () => {
    beforeEach(() => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    })

    it('says it needs one, with the reason the card gives', () => {
      renderBar()

      const bar = screen.getByRole('button', { name: 'Needs a connection' })
      expect(bar).toHaveAttribute('aria-disabled', 'true')
      expect(bar).toHaveAccessibleDescription(/once the connection is back/)
    })

    it('says so in Vietnamese', async () => {
      await applyLanguage('vi')

      renderBar()

      expect(
        screen.getByRole('button', { name: 'Cần có mạng' }),
      ).toBeInTheDocument()
    })

    it('opens nothing on a press', async () => {
      const user = userEvent.setup()
      const { requests } = fakeApi({})
      const { onOpenPanel, router } = renderBar({ roomy: true })

      await user.click(
        screen.getByRole('button', { name: 'Needs a connection' }),
      )

      expect(onOpenPanel).not.toHaveBeenCalled()
      expect(router.state.location.pathname).toBe('/')
      // The trips still load, for the trip in view, and no chat is asked for.
      expect(requests.filter(({ path }) => path.startsWith('/chats'))).toEqual(
        [],
      )
    })
  })
})
