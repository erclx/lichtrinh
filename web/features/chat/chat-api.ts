import { assistantStatus } from '@shared/assistant.ts'
import { type Chat, chatList, chatRead, chatThread } from '@shared/chats.ts'
import { contactSettings } from '@shared/settings.ts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { practiceRead } from '@/calendar-data/queries'
import { refreshMs } from '@/calendar-data/query-client'
import { isReplySaved } from '@/features/chat/turn'
import { apiFetch } from '@/lib/api'
import { usePracticeMode } from '@/practice/practice-context'

const segment = encodeURIComponent

/** Every chat read's key, named once so a send refreshes the right ones. */
export const chatKeys = {
  all: ['chat'] as const,
  list: () => ['chat', 'list'] as const,
  practiceList: () => ['chat', 'list', 'practice'] as const,
  thread: (id: string) => ['chat', 'thread', id] as const,
  status: () => ['chat', 'status'] as const,
  // A mutation's key, never read from the query cache.
  warm: () => ['chat', 'warm'] as const,
  contact: () => ['chat', 'contact'] as const,
}

/** The account's chats, most recently active first, whichever order arrives. */
export async function listChats() {
  const { chats } = await apiFetch('/chats', { schema: chatList })
  return chats.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/** The chats on the account's own practice trip, most recently active first. */
export async function listPracticeChats() {
  const { chats } = await apiFetch('/chats?practice=true', {
    schema: chatList,
  })
  return chats.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/**
 * The chat list read, being the practice chats alone while practice is on,
 * so a real chat, whose assistant changes the real plan, never opens there.
 */
function useChatListRead(): {
  queryKey: readonly string[]
  queryFn: () => Promise<Chat[]>
} {
  return usePracticeMode()
    ? { queryKey: chatKeys.practiceList(), queryFn: listPracticeChats }
    : { queryKey: chatKeys.list(), queryFn: listChats }
}

/**
 * Takes the id from the caller, so a retry after a lost answer adds no
 * second, and binds the chat to `tripId`, else to the trip the API picks.
 */
export async function createChat(id: string, tripId?: string) {
  const { chat } = await apiFetch('/chats', {
    method: 'POST',
    body: tripId === undefined ? { id } : { id, tripId },
    schema: chatRead,
  })
  return chat
}

export function readThread(id: string) {
  return apiFetch(`/chats/${segment(id)}`, { schema: chatThread })
}

export function readStatus() {
  return apiFetch('/assistant/status', { schema: assistantStatus })
}

/** Asks the workspace PC to load the model ahead of the first send. */
export function warm() {
  return apiFetch('/assistant/warm', { method: 'POST' })
}

/** The name the offline card asks the traveler to contact, or null for the admin. */
export async function readContact() {
  const { contactName } = await apiFetch('/settings', {
    schema: contactSettings,
  })
  return contactName
}

export function useChats() {
  return useQuery(useChatListRead())
}

const savingMs = 1_000

/**
 * One chat, asked again every second while `unsavedSend` names a send whose
 * reply the API is still saving after a Stop or a drop, so its cards arrive
 * without the usual 30 second wait.
 */
export function useThread(id: string, unsavedSend: string | null = null) {
  return useQuery({
    queryKey: chatKeys.thread(id),
    queryFn: () => readThread(id),
    refetchInterval: ({ state }) =>
      unsavedSend !== null &&
      !isReplySaved(state.data?.messages ?? [], unsavedSend)
        ? savingMs
        : refreshMs,
  })
}

/**
 * Starts a chat under an id kept until it lands, so a press retried after
 * a lost answer reaches the chat the first press made. It binds to the trip
 * passed, else to the one the API picks, or in practice to the practice trip.
 */
export function useStartChat() {
  const client = useQueryClient()
  const practice = usePracticeMode()
  const [id, setId] = useState(() => crypto.randomUUID())
  return useMutation({
    mutationFn: async (tripId?: string) =>
      createChat(
        id,
        tripId ??
          (practice
            ? (await client.fetchQuery(practiceRead)).trip.id
            : undefined),
      ),
    onSuccess: () => {
      setId(crypto.randomUUID())
      void client.invalidateQueries({ queryKey: chatKeys.list() })
    },
  })
}

/**
 * The chat a list opens for the trip in view: its most recent one, else the
 * most recent of all when no trip is in view, else null to start one.
 */
export function chatForTrip(
  chats: Chat[],
  tripId: string | undefined,
): Chat | null {
  if (tripId === undefined) return chats[0] ?? null
  return chats.find((chat) => chat.tripId === tripId) ?? null
}

/**
 * The chat the docked field opens on a phone: the trip in view's most recent
 * one, or a new one bound to that trip when it has none.
 */
export function useOpenChat() {
  const client = useQueryClient()
  const start = useStartChat()
  const read = useChatListRead()
  const open = async (tripId: string | undefined): Promise<string> => {
    const chats = await client.fetchQuery(read)
    return (
      chatForTrip(chats, tripId)?.id ?? (await start.mutateAsync(tripId)).id
    )
  }
  return { open, start }
}

export function useContact() {
  return useQuery({ queryKey: chatKeys.contact(), queryFn: readContact })
}
