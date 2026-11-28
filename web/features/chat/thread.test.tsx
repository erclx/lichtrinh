import '@/i18n/setup'

import type { AssistantStatus } from '@shared/assistant.ts'
import type { User } from '@shared/auth.ts'
import type { ChatEvent, ChatMessage } from '@shared/chats.ts'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { Thread } from '@/features/chat/thread'
import { applyLanguage } from '@/i18n/setup'
import { SessionContext, type SessionValue } from '@/session/session-context'
import { aTrip } from '@/test/calendar'
import {
  aChat,
  aMoveChange,
  anAddChange,
  aReply,
  aStep,
  aUserMessage,
} from '@/test/chat'
import { aUser, failure, fakeApi, json } from '@/test/fake-api'
import { aFakeStream, FakeMediaRecorder } from '@/test/media'

type Routes = Parameters<typeof fakeApi>[0]

// The polite region repeats a finished reply or step for a screen reader,
// so a finder reading what the eye sees skips it.
const liveRegion = '[aria-live], script, style'

function aStatus(online: boolean): AssistantStatus {
  return { online, lastAnsweredAt: null, model: 'lichtrinh-assistant' }
}

/**
 * A send's streamed answer holding these events. An open stream never
 * ends, standing for a turn still running when the test looks.
 */
function streamed(events: ChatEvent[], { open = false } = {}): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      }
      if (!open) controller.close()
    },
  })
  return new Response(body, {
    headers: { 'content-type': 'application/x-ndjson' },
  })
}

function chatApi(
  messages: ChatMessage[] | (() => ChatMessage[]),
  routes: Routes = {},
) {
  return fakeApi({
    'GET /chats/chat-today': () =>
      json({
        chat: aChat(),
        messages: typeof messages === 'function' ? messages() : messages,
      }),
    'GET /assistant/status': () => json(aStatus(true)),
    'POST /assistant/warm': () => new Response(null, { status: 202 }),
    'GET /settings': () => json({ contactName: null }),
    ...routes,
  })
}

const unused = async () => undefined

function aSession(user: User): SessionValue {
  return {
    status: 'signed-in',
    user,
    signIn: unused,
    signOut: unused,
    refresh: unused,
    saveLanguage: unused,
  }
}

function renderThread(
  layout: 'page' | 'panel' = 'panel',
  user = aUser({ canChat: true }),
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchInterval: false },
      mutations: { retry: false },
    },
  })
  const router = createMemoryRouter(
    [
      {
        path: '/chats/:chatId',
        element: <Thread chatId="chat-today" layout={layout} />,
      },
    ],
    { initialEntries: ['/chats/chat-today'] },
  )
  render(
    <SessionContext value={aSession(user)}>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </SessionContext>,
  )
  return { router }
}

async function send(text: string) {
  const user = userEvent.setup()
  await user.type(
    await screen.findByLabelText('Message the assistant'),
    `${text}{Enter}`,
  )
  return user
}

beforeEach(async () => {
  await applyLanguage('en')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Thread', () => {
  describe('a turn', () => {
    it('shows the sent message and thinking before any event', async () => {
      chatApi([], {
        'POST /chats/chat-today/messages': () => streamed([], { open: true }),
      })
      renderThread()

      await send('pho sang mai luc 7 gio')

      expect(screen.getByText('pho sang mai luc 7 gio')).toBeInTheDocument()
      expect(await screen.findByText('Thinking…')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument()
    })

    it('shows each step in plain words while it works', async () => {
      chatApi([], {
        'POST /chats/chat-today/messages': () =>
          streamed([{ type: 'step', step: aStep() }], { open: true }),
      })
      renderThread()

      await send('pho sang mai luc 7 gio')

      expect(
        await screen.findByText('Added “Pho breakfast” at 07:00, Fri, May 16', {
          ignore: liveRegion,
        }),
      ).toBeInTheDocument()
    })

    it('draws a streaming reply bold before it saves', async () => {
      chatApi([], {
        'POST /chats/chat-today/messages': () =>
          streamed([{ type: 'delta', text: 'Free on **Sat 17**' }], {
            open: true,
          }),
      })
      renderThread()

      await send('thu bay con trong khong')

      expect(
        (await screen.findByText('Sat 17', { ignore: liveRegion })).tagName,
      ).toBe('STRONG')
    })

    it('shows the reply with one card and Undo per change', async () => {
      const reply = aReply({ changes: [anAddChange(), aMoveChange()] })
      chatApi([], {
        'POST /chats/chat-today/messages': () =>
          streamed([
            { type: 'delta', text: 'Done.' },
            { type: 'done', message: reply },
          ]),
      })
      renderThread()

      await send('pho sang mai luc 7 gio')

      expect(
        await screen.findByText(reply.text, { ignore: liveRegion }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Undo “Pho breakfast”' }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Undo “Sunset boat trip”' }),
      ).toBeInTheDocument()
    })

    it('says nothing changed on a failure before any change, and Try again resends', async () => {
      const { requests } = chatApi([], {
        'POST /chats/chat-today/messages': () =>
          streamed([
            {
              type: 'error',
              code: 'assistant_failed',
              changed: false,
              message: aReply({ status: 'failed', text: '' }),
            },
          ]),
      })
      renderThread()
      const user = await send('ca phe luc 3 gio')

      expect(
        await screen.findByText('Nothing in the plan changed.'),
      ).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Try again' }))

      const sends = requests.filter(({ method }) => method === 'POST')
      const bodies = sends
        .filter(({ path }) => path === '/chats/chat-today/messages')
        .map(({ body }) => body)
      expect(bodies).toHaveLength(2)
      expect(bodies[1]).toMatchObject({ text: 'ca phe luc 3 gio' })
      expect(bodies[1]).not.toMatchObject({
        id: (bodies[0] as { id: string }).id,
      })
    })

    it('says some changes were made when the connection drops after one', async () => {
      chatApi([], {
        'POST /chats/chat-today/messages': () =>
          streamed([{ type: 'change', changeId: 'change-breakfast' }]),
      })
      renderThread()

      await send('pho sang mai luc 7 gio')

      expect(
        await screen.findByText(
          'Some changes were made, each shown here with Undo.',
        ),
      ).toBeInTheDocument()
    })

    it('ends stopped on Stop and keeps the change with its Undo', async () => {
      let saved: ChatMessage[] = []
      chatApi(() => saved, {
        'POST /chats/chat-today/messages': ({ body }) => {
          const { id } = body as { id: string }
          saved = [
            aUserMessage({ id }),
            aReply({ status: 'stopped', text: '', changes: [anAddChange()] }),
          ]
          return streamed([{ type: 'change', changeId: 'change-breakfast' }], {
            open: true,
          })
        },
      })
      renderThread()
      const user = await send('pho sang mai luc 7 gio')
      await screen.findByRole('button', { name: 'Stop' })

      await user.click(screen.getByRole('button', { name: 'Stop' }))

      expect(
        await screen.findByRole('button', { name: 'Undo “Pho breakfast”' }),
      ).toBeInTheDocument()
      expect(screen.getByText(/^Stopped\./)).toBeInTheDocument()
      expect(screen.queryByText(/Nothing in the plan changed/)).toBeNull()
    })

    it('reads a busy refusal as still answering, never as offline', async () => {
      chatApi([], {
        'POST /chats/chat-today/messages': () => failure('assistant_busy', 409),
      })
      renderThread()

      await send('ca phe')

      expect(
        await screen.findByText(/still answering another message/),
      ).toBeInTheDocument()
      expect(screen.queryByText('The assistant is offline')).toBeNull()
    })
  })

  describe('a chat whose trip is gone', () => {
    it('says the trip is gone and offers New chat rather than a retry', async () => {
      chatApi([], {
        'POST /chats/chat-today/messages': () => failure('no_trip', 409),
      })
      renderThread()

      await send('ca phe')

      expect(await screen.findByText(/trip is gone/)).toBeInTheDocument()
      expect(screen.queryByText(/Try again in a few minutes/)).toBeNull()
      expect(
        screen.getByRole('button', { name: 'New chat' }),
      ).toBeInTheDocument()
    })

    it('opens the new chat once New chat is pressed', async () => {
      const { requests } = chatApi([], {
        'POST /chats/chat-today/messages': () => failure('no_trip', 409),
        'POST /chats': ({ body }) =>
          json({ chat: aChat({ id: (body as { id: string }).id }) }, 201),
      })
      const { router } = renderThread('page')
      const user = await send('ca phe')

      await user.click(await screen.findByRole('button', { name: 'New chat' }))

      const created = requests.find(
        ({ method, path }) => method === 'POST' && path === '/chats',
      )
      const { id } = (created?.body ?? { id: 'none' }) as { id: string }
      await vi.waitFor(() =>
        expect(router.state.location.pathname).toBe(`/chats/${id}`),
      )
    })
  })

  describe('the model loading', () => {
    const loadingText =
      'Starting the assistant… the first time takes a few seconds'

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
    })

    afterEach(() => {
      vi.runOnlyPendingTimers()
      vi.useRealTimers()
    })

    function heldWarm() {
      let answer: (response: Response) => void = () => undefined
      const route = () =>
        new Promise<Response>((resolve) => {
          answer = resolve
        })
      return { route, answer: (response: Response) => answer(response) }
    }

    async function warmAsked(requests: { path: string }[]) {
      await vi.waitFor(() => {
        expect(requests.map((request) => request.path)).toContain(
          '/assistant/warm',
        )
      })
    }

    it('shows the line once the warm runs past a second and clears it when the warm returns', async () => {
      const warm = heldWarm()
      const { requests } = chatApi([], { 'POST /assistant/warm': warm.route })
      renderThread()
      await warmAsked(requests)

      expect(screen.queryByText(loadingText)).toBeNull()
      await vi.advanceTimersByTimeAsync(1_000)
      expect(await screen.findByText(loadingText)).toBeInTheDocument()
      expect(screen.getByLabelText('Message the assistant')).toHaveAttribute(
        'placeholder',
        'You can still type, it answers once ready',
      )

      warm.answer(new Response(null, { status: 202 }))
      await waitFor(() => {
        expect(screen.queryByText(loadingText)).toBeNull()
      })
      expect(screen.getByLabelText('Message the assistant')).toHaveAttribute(
        'placeholder',
        'Message…',
      )
    })

    it('shows nothing for a warm that returns inside a second', async () => {
      const { requests } = chatApi([])
      renderThread()
      await warmAsked(requests)

      await vi.advanceTimersByTimeAsync(1_500)

      expect(screen.queryByText(loadingText)).toBeNull()
    })

    it('clears the line when the warm fails', async () => {
      const warm = heldWarm()
      const { requests } = chatApi([], { 'POST /assistant/warm': warm.route })
      renderThread()
      await warmAsked(requests)
      await vi.advanceTimersByTimeAsync(1_000)
      await screen.findByText(loadingText)

      warm.answer(failure('assistant_unavailable', 503))

      await waitFor(() => {
        expect(screen.queryByText(loadingText)).toBeNull()
      })
    })

    it('sends one warm for the dock and the sheet mounted together', async () => {
      const { requests } = chatApi([])
      const client = new QueryClient({
        defaultOptions: {
          queries: { retry: false },
          mutations: { retry: false },
        },
      })
      render(
        <SessionContext value={aSession(aUser({ canChat: true }))}>
          <QueryClientProvider client={client}>
            <RouterProvider
              router={createMemoryRouter([
                {
                  path: '/',
                  element: (
                    <>
                      <Thread chatId="chat-today" layout="panel" />
                      <Thread chatId="chat-today" layout="panel" />
                    </>
                  ),
                },
              ])}
            />
          </QueryClientProvider>
        </SessionContext>,
      )
      await warmAsked(requests)

      await vi.advanceTimersByTimeAsync(1_500)

      expect(
        requests.filter((request) => request.path === '/assistant/warm'),
      ).toHaveLength(1)
    })
  })

  describe('offline', () => {
    it('names the contact the admin set and turns the box off', async () => {
      chatApi([], {
        'GET /assistant/status': () => json(aStatus(false)),
        'GET /settings': () => json({ contactName: 'Anh cả' }),
      })
      renderThread()

      expect(
        await screen.findByText('The assistant is offline'),
      ).toBeInTheDocument()
      expect(
        await screen.findByText('Ask Anh cả to turn it back on.'),
      ).toBeInTheDocument()
      expect(screen.getByLabelText('Message the assistant')).toBeDisabled()
    })

    it('asks the workspace PC to warm only once it reads online', async () => {
      const { requests } = chatApi([], {
        'GET /assistant/status': () => json(aStatus(false)),
      })
      renderThread()

      await screen.findByText('The assistant is offline')

      expect(requests.some(({ path }) => path === '/assistant/warm')).toBe(
        false,
      )
    })

    it('names the admin when no contact is set', async () => {
      chatApi([], { 'GET /assistant/status': () => json(aStatus(false)) })
      renderThread()

      expect(
        await screen.findByText('Ask the admin to turn it back on.'),
      ).toBeInTheDocument()
    })

    it('offers Notify in the card once a way to notify is set', async () => {
      chatApi([], {
        'GET /assistant/status': () => json(aStatus(false)),
        'GET /notices': () =>
          json({ reachable: true, assistant: null, voice: null }),
      })
      renderThread()

      expect(
        await screen.findByRole('button', { name: 'Notify the admin' }),
      ).toBeInTheDocument()
    })

    it('tells an admin to turn the computer on, and offers no Notify', async () => {
      chatApi([], {
        'GET /assistant/status': () => json(aStatus(false)),
        'GET /notices': () =>
          json({ reachable: true, assistant: null, voice: null }),
      })
      renderThread('panel', aUser({ role: 'admin', canChat: true }))

      expect(
        await screen.findByText('Turn the home computer on to bring it back.'),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Notify the admin' }),
      ).toBeNull()
    })

    it('shows no offline card and no Notify with no connection', async () => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      chatApi([aUserMessage(), aReply({ status: 'failed', text: '' })], {
        'GET /assistant/status': () => json(aStatus(false)),
      })
      renderThread()

      expect(
        await screen.findByText('The connection dropped partway'),
      ).toBeInTheDocument()
      expect(screen.queryByText('The assistant is offline')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
      expect(screen.getByLabelText('Message the assistant')).toHaveAttribute(
        'placeholder',
        'Needs a connection',
      )
    })

    it('shows the offline card when a send finds the workspace PC off', async () => {
      let online = true
      chatApi([], {
        'GET /assistant/status': () => json(aStatus(online)),
        'POST /chats/chat-today/messages': () => {
          online = false
          return failure('assistant_unavailable', 503)
        },
      })
      renderThread()

      await send('ca phe')

      expect(
        await screen.findByText('The assistant is offline'),
      ).toBeInTheDocument()
    })
  })

  describe('a saved chat', () => {
    it('opens where it stopped, with Undone on an undone change', async () => {
      chatApi([
        aUserMessage(),
        aReply({
          changes: [anAddChange({ undoneBy: 'change-undo' }), aMoveChange()],
        }),
      ])
      renderThread()

      expect(await screen.findByText(aReply().text)).toBeInTheDocument()
      expect(screen.getByText('Undone')).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Undo “Sunset boat trip”' }),
      ).toBeInTheDocument()
    })

    it('names the trip the chat plans above the messages', async () => {
      chatApi([aUserMessage(), aReply()], {
        'GET /trips': () =>
          json({
            trips: [
              aTrip({ id: 'trip-hills', name: 'A week on Đồi Sương' }),
              aTrip({ id: 'trip-river', name: 'Trip to Sông Mây' }),
            ],
          }),
      })
      renderThread()

      expect(await screen.findByText('Trip to Sông Mây')).toBeInTheDocument()
      expect(screen.queryByText('A week on Đồi Sương')).toBeNull()
    })

    it('draws a saved reply bold and listed, without its asterisks', async () => {
      chatApi([
        aUserMessage(),
        aReply({ text: '**Sat 17** coffee\n\n- Pier lunch\n- Night market' }),
      ])
      renderThread()

      expect((await screen.findByText('Sat 17')).tagName).toBe('STRONG')
      expect(screen.getByText('Night market').tagName).toBe('LI')
    })

    it('offers Try again on a failed reply that ends the chat', async () => {
      chatApi([
        aUserMessage(),
        aReply({ status: 'failed', text: '', changes: [] }),
      ])
      renderThread()

      expect(
        await screen.findByRole('button', { name: 'Try again' }),
      ).toBeInTheDocument()
    })
  })

  describe('live words', () => {
    const turnId = '5c7d1e2f-3a4b-4c5d-8e9f-0a1b2c3d4e5f'

    beforeEach(() => {
      vi.stubGlobal('MediaRecorder', FakeMediaRecorder)
      vi.spyOn(crypto, 'randomUUID').mockReturnValue(turnId)
      const { stream } = aFakeStream()
      vi.stubGlobal('navigator', {
        ...navigator,
        // The spread above misses it, since it is a getter on the prototype.
        onLine: true,
        mediaDevices: { getUserMedia: async () => stream },
      })
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it.each(['page', 'panel'] as const)(
      'stand over an inert list in the %s layout, and leave it whole on landing',
      async (layout) => {
        const user = userEvent.setup()
        chatApi([aUserMessage({ text: 'pho sang mai' })], {
          [`PUT /voice/live/${turnId}?from=0`]: () =>
            json({ text: 'doi an toi', heard: 1 }),
          [`PUT /voice/transcriptions/${turnId}`]: () =>
            json({
              id: turnId,
              text: 'doi an toi sang 8 gio',
              model: 'qwen3-asr-1.7b',
              audioMs: 2100,
              ms: 900,
            }),
        })
        renderThread(layout)
        const asked = await screen.findByText('pho sang mai')
        expect(asked.closest('[inert]')).toBeNull()

        await user.click(screen.getByRole('button', { name: 'Talk' }))
        await screen.findByText('doi an toi')
        const covered = asked.closest('[inert]')
        await user.click(
          screen.getByRole('button', { name: 'Stop and write it down' }),
        )

        expect(
          await screen.findByLabelText('Message the assistant'),
        ).toHaveValue('doi an toi sang 8 gio')
        expect(covered).not.toBeNull()
        // The very row the words covered, never a list drawn again.
        expect(screen.getByText('pho sang mai')).toBe(asked)
        expect(asked.closest('[inert]')).toBeNull()
        expect(screen.queryByText('doi an toi')).toBeNull()
      },
    )
  })
})
