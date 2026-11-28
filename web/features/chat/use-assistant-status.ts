import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

import { chatKeys, readStatus, warm } from '@/features/chat/chat-api'

const statusMs = 30_000

// A warm model answers inside this, so the line never flashes for one.
const loadingAfterMs = 1_000

/**
 * Whether the workspace PC and its voice answer, read every 30 seconds while
 * visible, warming the model on the first online read. Each is null unread.
 * `loading` turns on once a warm has run past a second, and off when it ends.
 */
export function useAssistantStatus(): {
  online: boolean | null
  voiceOnline: boolean | null
  loading: boolean
} {
  const client = useQueryClient()
  const status = useQuery({
    queryKey: chatKeys.status(),
    queryFn: readStatus,
    refetchInterval: statusMs,
    refetchIntervalInBackground: false,
  })
  // Never paused offline, since a paused warm would read as loading forever.
  const { mutate: startWarm } = useMutation({
    mutationKey: chatKeys.warm(),
    mutationFn: warm,
    networkMode: 'always',
  })
  const warming = useIsMutating({ mutationKey: chatKeys.warm() }) > 0
  const online = status.data?.online ?? null
  const warmed = useRef(false)

  // The page, the dock, and the sheet share one warm rather than each
  // sending its own. Offline, warm answers 503, which the browser logs
  // however it is caught.
  useEffect(() => {
    if (online !== true || warmed.current) return
    warmed.current = true
    if (client.isMutating({ mutationKey: chatKeys.warm() }) > 0) return
    startWarm()
  }, [online, client, startWarm])

  return {
    online,
    voiceOnline: status.data?.voice?.online ?? null,
    loading: useShownAfter(warming, loadingAfterMs),
  }
}

/** True once `active` has held for `ms`, and false the moment it drops. */
function useShownAfter(active: boolean, ms: number): boolean {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setShown(true), ms)
    return () => {
      clearTimeout(timer)
      setShown(false)
    }
  }, [active, ms])

  return active && shown
}
