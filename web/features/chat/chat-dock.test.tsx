import '@/i18n/setup'

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { applyLanguage } from '@/i18n/setup'
import { aTrip } from '@/test/calendar'
import { aChat } from '@/test/chat'
import { aUser, fakeApi, json } from '@/test/fake-api'
import { renderRoute } from '@/test/render-route'

type Routes = Parameters<typeof fakeApi>[0]

const river = aTrip()
const hills = aTrip({
  id: 'trip-hills',
  name: 'Trip to Đồi Gió',
  startsOn: '2031-08-01',
  endsOn: '2031-08-05',
})

const riverChat = aChat({
  id: 'river-older',
  title: 'River plans',
  updatedAt: '2031-05-14T03:00:00.000Z',
})
const hillsChat = aChat({
  id: 'hills-newest',
  tripId: 'trip-hills',
  title: 'Hills plans',
  updatedAt: '2031-05-15T03:00:00.000Z',
})

/** A traveler on a laptop, mid-way through the river trip. */
function laptopApi(routes: Routes = {}) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.startsWith('(min-width'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  return fakeApi({
    'GET /auth/me': () => json(aUser({ canChat: true })),
    'GET /trips': () => json({ trips: [river, hills] }),
    'GET /assistant/status': () =>
      json({
        online: true,
        lastAnsweredAt: null,
        model: 'lichtrinh-assistant',
      }),
    'POST /assistant/warm': () => new Response(null, { status: 202 }),
    'GET /settings': () => json({ contactName: null }),
    'GET /chats/river-older': () => json({ chat: riverChat, messages: [] }),
    'GET /chats/hills-newest': () => json({ chat: hillsChat, messages: [] }),
    ...routes,
  })
}

const dock = () => screen.findByRole('complementary', { name: /plans|chat/i })

beforeEach(async () => {
  localStorage.clear()
  vi.setSystemTime(new Date('2031-05-15T05:00:00.000Z'))
  await applyLanguage('en')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('the chat dock', () => {
  it('opens on the chat of the trip in view, not the latest other one', async () => {
    laptopApi({ 'GET /chats': () => json({ chats: [hillsChat, riverChat] }) })

    renderRoute('/')

    expect(
      await within(await dock()).findByRole('heading', { name: 'River plans' }),
    ).toBeInTheDocument()
  })

  it('opens on the chat of the trip a trip page shows', async () => {
    laptopApi({ 'GET /chats': () => json({ chats: [riverChat, hillsChat] }) })

    renderRoute('/trips/trip-hills')

    expect(
      await within(await dock()).findByRole('heading', { name: 'Hills plans' }),
    ).toBeInTheDocument()
  })

  it('starts a chat bound to the trip in view when a press opens it on none', async () => {
    const user = userEvent.setup()
    localStorage.setItem('lichtrinh.chatClosed', 'true')
    let chats = [hillsChat]
    const fresh = aChat({ id: 'river-new', title: null })
    const { requests } = laptopApi({
      'GET /chats': () => json({ chats }),
      'POST /chats': () => {
        chats = [fresh, hillsChat]
        return json({ chat: fresh }, 201)
      },
      'GET /chats/river-new': () => json({ chat: fresh, messages: [] }),
    })
    renderRoute('/')

    await user.click(
      await screen.findByRole('button', {
        name: 'Message or talk to the assistant…',
      }),
    )

    expect(
      await within(await dock()).findByRole('heading', { name: 'New chat' }),
    ).toBeInTheDocument()
    expect(requests.find(({ method }) => method === 'POST')?.body).toEqual({
      id: expect.any(String),
      tripId: 'trip-river',
    })
  })

  it('offers New chat, and starts none, when open from load on a trip with no chat', async () => {
    const { requests } = laptopApi({
      'GET /chats': () => json({ chats: [hillsChat] }),
    })

    renderRoute('/')

    expect(
      await within(await dock()).findByRole('button', { name: 'New chat' }),
    ).toBeInTheDocument()
    expect(requests.some(({ method }) => method === 'POST')).toBe(false)
  })

  it('heads the chat with a row back to all chats and a close', async () => {
    laptopApi({ 'GET /chats': () => json({ chats: [riverChat] }) })

    renderRoute('/')
    const panel = await dock()

    expect(
      await within(panel).findByRole('link', { name: 'All chats' }),
    ).toHaveAttribute('href', '/chats')
    expect(
      within(panel).getByRole('button', { name: 'Close the chat' }),
    ).toBeInTheDocument()
  })
})
