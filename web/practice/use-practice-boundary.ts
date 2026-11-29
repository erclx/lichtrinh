import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { matchPath, useLocation } from 'react-router'

import { getEntry } from '@/calendar-data/api'
import { calendarKeys, practiceRead } from '@/calendar-data/queries'
import { chatKeys, readThread } from '@/features/chat/chat-api'

import { usePractice } from './practice-context'

/**
 * The trip a page names by its address, or `new` for one about to be made,
 * with no read, which a trip page, its days, and the entry form carry.
 */
function tripInAddress(pathname: string, search: string): string | undefined {
  const onTrip = matchPath('/trips/:tripId/*', pathname)?.params.tripId
  if (onTrip !== undefined) return onTrip
  if (matchPath('/entries/new', pathname) !== null) {
    return new URLSearchParams(search).get('trip') ?? undefined
  }
  return undefined
}

/**
 * Leaves practice when the page in view belongs to a trip other than the
 * practice trip, as Back to a page from before practice reaches, since a
 * write there would land on the real plan under the practice bar.
 */
export function usePracticeBoundary() {
  const { on, exit } = usePractice()
  const { pathname, search } = useLocation()
  const practice = useQuery({ ...practiceRead, enabled: on })
  const entryId = matchPath('/entries/:entryId/*', pathname)?.params.entryId
  const chatId = matchPath('/chats/:chatId', pathname)?.params.chatId
  const entry = useQuery({
    queryKey: calendarKeys.entry(entryId ?? ''),
    queryFn: () => getEntry(entryId ?? ''),
    enabled: on && entryId !== undefined && entryId !== 'new',
  })
  const thread = useQuery({
    queryKey: chatKeys.thread(chatId ?? ''),
    queryFn: () => readThread(chatId ?? ''),
    enabled: on && chatId !== undefined,
  })
  const practiceId = practice.data?.trip.id
  const shown =
    tripInAddress(pathname, search) ??
    entry.data?.tripId ??
    thread.data?.chat.tripId
  const outside =
    on &&
    practiceId !== undefined &&
    shown !== undefined &&
    shown !== practiceId

  useEffect(() => {
    if (outside) exit()
  }, [outside, exit])
}
