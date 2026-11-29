import '@/i18n/setup'

import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { anEntry, aTrip } from '@/test/calendar'
import { aChat, aReply } from '@/test/chat'
import { aUser, fakeApi, json } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

type Routes = Parameters<typeof fakeApi>[0]

const traveler = aUser({ id: 'user-traveler', canChat: true })

function travelerApi(routes: Routes = {}) {
  return fakeApi({
    'GET /auth/me': () => json(traveler),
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

function idOf(body: unknown): string {
  return typeof body === 'object' && body !== null && 'id' in body
    ? String(body.id)
    : ''
}

beforeEach(async () => {
  localStorage.clear()
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('ChatListPage', () => {
  it('lists the chats most recently active first', async () => {
    travelerApi({
      'GET /chats': () =>
        json({
          chats: [
            aChat({
              id: 'older',
              title: 'Moving dinner',
              updatedAt: '2031-05-14T12:00:00.000Z',
            }),
            aChat({
              id: 'newer',
              title: 'Plan for today',
              updatedAt: '2031-05-15T03:00:00.000Z',
            }),
          ],
        }),
    })

    renderRoute('/chats')

    const rows = within(await screen.findByRole('list')).getAllByRole('link')
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      '/chats/newer',
      '/chats/older',
    ])
  })

  it("shows each chat's last message under its title", async () => {
    travelerApi({
      'GET /chats': () =>
        json({
          chats: [
            aChat({
              title: 'Moving dinner',
              lastMessage: 'Dinner is at 20:00.',
            }),
          ],
        }),
    })

    renderRoute('/chats')

    const row = await screen.findByRole('link', { name: /Moving dinner/ })
    expect(within(row).getByText('Dinner is at 20:00.')).toBeInTheDocument()
  })

  it.each([
    ['has no message yet', { lastMessage: null }],
    ['comes from an answer without the field', {}],
  ])('shows the title and the time alone when a chat %s', async (_, chat) => {
    vi.setSystemTime(new Date('2031-06-20T05:00:00.000Z'))
    travelerApi({
      'GET /chats': () =>
        json({
          chats: [
            aChat({
              title: 'Moving dinner',
              updatedAt: '2031-05-15T12:00:00.000Z',
              ...chat,
            }),
          ],
        }),
    })

    renderRoute('/chats')

    const row = await screen.findByRole('link', { name: /Moving dinner/ })
    expect(row).toHaveTextContent(/^Moving dinner5\/15$/)
  })

  it('shows the new last message on the way back from a send', async () => {
    const user = userEvent.setup()
    let lastMessage = 'Invented first reply'
    travelerApi({
      'GET /chats': () => json({ chats: [aChat({ lastMessage })] }),
      'GET /chats/chat-today': () => json({ chat: aChat(), messages: [] }),
      'POST /chats/chat-today/messages': () => {
        lastMessage = 'Invented second reply'
        return new Response(
          `${JSON.stringify({ type: 'done', message: aReply({ text: lastMessage }) })}\n`,
          { headers: { 'content-type': 'application/x-ndjson' } },
        )
      },
    })
    const { router } = renderRoute('/chats')
    await user.click(await screen.findByRole('link', { name: /first reply/ }))
    await user.type(
      await screen.findByLabelText('Message the assistant'),
      'pho sang mai{Enter}',
    )
    await screen.findByText('Invented second reply', {
      ignore: '[aria-live], script, style',
    })

    await act(() => router.navigate('/chats'))

    expect(
      await screen.findByRole('link', { name: /second reply/ }),
    ).toBeInTheDocument()
  })

  it('offers one New chat, a compose icon in the title row, while chats exist', async () => {
    travelerApi({ 'GET /chats': () => json({ chats: [aChat()] }) })

    renderRoute('/chats')
    await screen.findByRole('link', { name: /Plan for today/ })

    expect(screen.getAllByRole('button', { name: 'New chat' })).toHaveLength(1)
  })

  it('previews a reply in plain words beside its trip', async () => {
    travelerApi({
      'GET /trips': () => json({ trips: [aTrip()] }),
      'GET /chats': () =>
        json({
          chats: [aChat({ lastMessage: '- **16:00–17:00** Flower market' })],
        }),
    })

    renderRoute('/chats')

    const row = await screen.findByRole('link', { name: /Plan for today/ })
    expect(await within(row).findByText('Trip to Sông Mây')).toBeInTheDocument()
    expect(within(row).getByText('16:00–17:00 Flower market')).toBeVisible()
  })

  it('offers New chat when there are no chats yet', async () => {
    travelerApi({ 'GET /chats': () => json({ chats: [] }) })

    renderRoute('/chats')

    const empty = await screen.findByRole('region', { name: 'No chats yet' })

    expect(
      within(empty).getByRole('button', { name: 'New chat' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'New chat' })).toHaveLength(1)
  })

  it('opens the new chat once New chat is pressed', async () => {
    const user = userEvent.setup()
    const { requests } = travelerApi({
      'GET /chats': () => json({ chats: [] }),
      'POST /chats': ({ body }) =>
        json({ chat: aChat({ id: idOf(body), title: null }) }, 201),
    })
    const { router } = renderRoute('/chats')
    const empty = await screen.findByRole('region', { name: 'No chats yet' })

    await user.click(within(empty).getByRole('button', { name: 'New chat' }))

    const created = idOf(requests.find(({ method }) => method === 'POST')?.body)
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(`/chats/${created}`),
    )
  })

  it('shows the not-found page to an account that cannot chat', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ canChat: false })) })

    renderRoute('/chats')

    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
  })

  it('shows the not-found page at a chat typed by hand without chat', async () => {
    fakeApi({ 'GET /auth/me': () => json(aUser({ canChat: false })) })

    renderRoute('/chats/chat-today')

    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
  })
})

const field = 'Message or talk to the assistant…'

describe('the docked field', () => {
  it('shows on Today for an account that can chat', async () => {
    travelerApi()

    renderRoute('/')

    expect(
      await screen.findByRole('button', { name: field }),
    ).toBeInTheDocument()
  })

  it('stays away for an account that cannot chat', async () => {
    fakeApi({
      'GET /auth/me': () => json(aUser({ canChat: false })),
      'GET /trips': () => json({ trips: [] }),
    })

    renderRoute('/')
    await screen.findByRole('heading', { name: 'Today' })

    expect(screen.queryByRole('button', { name: field })).toBeNull()
  })

  it('stands aside on the entry form', async () => {
    travelerApi()

    renderRoute('/entries/new')
    await screen.findByRole('heading', { name: 'Add an activity' })

    expect(screen.queryByRole('button', { name: field })).toBeNull()
  })

  it('gives its place to the undo toast, whose Undo a tap there reaches', async () => {
    const market = anEntry({ id: 'entry-market', title: 'Flower market' })
    let deleted = false
    travelerApi({
      'GET /entries/entry-market': () => json({ entry: market }),
      'GET /trips/trip-river': () =>
        json({ trip: aTrip(), entries: deleted ? [] : [market] }),
      'DELETE /entries/entry-market': () => {
        deleted = true
        return json({ changeId: 'change-delete' })
      },
    })
    const user = userEvent.setup()
    renderRoute('/entries/entry-market')
    expect(await screen.findByRole('button', { name: field })).toBeVisible()

    await user.click(
      await screen.findByRole('button', { name: 'Delete this activity' }),
    )
    const sheet = await screen.findByRole('alertdialog')
    await user.click(within(sheet).getByRole('button', { name: 'Delete' }))
    await screen.findByText('Deleted “Flower market”')

    expect(screen.queryByRole('button', { name: field })).toBeNull()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('opens the most recent chat on a phone', async () => {
    const user = userEvent.setup()
    travelerApi({
      'GET /chats': () =>
        json({
          chats: [
            aChat({ id: 'older', updatedAt: '2031-05-14T12:00:00.000Z' }),
            aChat({ id: 'newer', updatedAt: '2031-05-15T03:00:00.000Z' }),
          ],
        }),
      'GET /chats/newer': () => json({ chat: aChat(), messages: [] }),
    })
    const { router } = renderRoute('/')

    await user.click(await screen.findByRole('button', { name: field }))

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/chats/newer'),
    )
  })
})
