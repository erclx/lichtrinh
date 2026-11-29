import { useQuery } from '@tanstack/react-query'
import { MicIcon } from 'lucide-react'
import { type Ref, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'

import {
  chatKeys,
  readStatus,
  useContact,
  useOpenChat,
} from '@/features/chat/chat-api'
import { StartFailed } from '@/features/chat/start-failed'
import { useTripInView } from '@/features/chat/trip-in-view'
import {
  requestListen,
  takeListenRequest,
} from '@/features/chat/voice/listen-request'
import { useMediaQuery } from '@/hooks/use-media-query'
import { cn } from '@/lib/utils'
import { useOnline } from '@/offline/connection'
import { offlineReasonId, waitingClass } from '@/offline/offline-card'

interface DockedFieldProps {
  /** Opens the sheet or the dock, which a phone has no room for. */
  onOpenPanel: () => void
  fieldRef: Ref<HTMLButtonElement>
  /** The reader is an admin, whose off card has nobody to ask. */
  admin: boolean
}

const statusMs = 30_000

const focusRing =
  'outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background'

/**
 * The slim field docked at the page's foot that opens the trip in view's chat,
 * its mic already listening. With the assistant off a card says whom to ask.
 */
export function DockedField({
  onOpenPanel,
  fieldRef,
  admin,
}: DockedFieldProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const roomy = useMediaQuery('(min-width: 480px)')
  const { open } = useOpenChat()
  const tripId = useTripInView()
  const { pathname, search } = useLocation()
  const [error, setError] = useState<unknown>(null)
  const [opening, setOpening] = useState(false)
  const online = useOnline()
  // Read without warming the model, which only an opened chat asks for.
  const status = useQuery({
    queryKey: chatKeys.status(),
    queryFn: readStatus,
    refetchInterval: statusMs,
    refetchIntervalInBackground: false,
    enabled: online,
  })
  const assistantOff = online && status.data?.online === false
  const voiceOff = status.data?.voice?.online === false

  async function press({ listen }: { listen: boolean }) {
    if (!online || opening) return
    // A press of the field itself spends a request a failed mic press left.
    if (listen) requestListen()
    else takeListenRequest()
    if (roomy) {
      onOpenPanel()
      return
    }
    setError(null)
    setOpening(true)
    try {
      const chatId = await open(tripId)
      // The chat's close returns here, a reload on the thread included.
      await navigate(`/chats/${encodeURIComponent(chatId)}`, {
        state: { from: `${pathname}${search}` },
      })
    } catch (caught) {
      takeListenRequest()
      setError(caught)
    } finally {
      setOpening(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-2">
      {error !== null && <StartFailed error={error} />}
      {assistantOff ? (
        <AssistantOffCard
          fieldRef={fieldRef}
          admin={admin}
          onOpen={() => void press({ listen: false })}
        />
      ) : (
        <div
          data-tutorial-target="talk"
          className={cn(
            'flex min-h-13 w-full items-center gap-2 rounded-full border-[1.5px] border-border bg-card py-1.5 pr-1.5 pl-1.5 text-card-foreground shadow-[0_2px_10px_rgb(0_0_0/0.08)]',
            !online && waitingClass,
          )}
        >
          <button
            ref={fieldRef}
            type="button"
            onClick={() => void press({ listen: false })}
            aria-disabled={opening || !online}
            aria-describedby={online ? undefined : offlineReasonId}
            className={cn(
              'flex min-h-target min-w-0 flex-1 items-center rounded-full px-3.5 text-left text-base text-muted-foreground',
              focusRing,
            )}
          >
            <span className="truncate">
              {t(online ? 'chat.fieldPlaceholder' : 'offline.needsConnection')}
            </span>
          </button>
          {online && !voiceOff && (
            <button
              type="button"
              onClick={() => void press({ listen: true })}
              aria-label={t('chat.talk')}
              aria-disabled={opening}
              className={cn(
                'inline-flex size-target shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground active:opacity-90',
                focusRing,
              )}
            >
              <MicIcon
                aria-hidden="true"
                className="size-6"
                strokeWidth={2.2}
              />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * The field's place while the workspace PC is off: says so, that the plan
 * still edits by hand, and whom to ask, and opens the chat, whose card can
 * notify the admin.
 */
function AssistantOffCard({
  fieldRef,
  admin,
  onOpen,
}: {
  fieldRef: Ref<HTMLButtonElement>
  admin: boolean
  onOpen: () => void
}) {
  const { t } = useTranslation()
  const contact = useContact()
  const contactName = contact.data ?? null
  const ask = admin
    ? t('chat.offlineSelf')
    : contactName === null
      ? t('chat.offlineAdmin')
      : t('chat.offlineContact', { name: contactName })

  return (
    <button
      ref={fieldRef}
      type="button"
      onClick={onOpen}
      className={cn(
        'flex w-full flex-col gap-0.5 rounded-2xl border-[1.5px] border-border bg-card px-4 py-3 text-left text-card-foreground shadow-[0_2px_10px_rgb(0_0_0/0.08)] [@media(hover:hover)]:hover:bg-muted',
        focusRing,
      )}
    >
      <span className="text-base font-extrabold">{t('chat.offlineTitle')}</span>
      <span className="text-sm text-muted-foreground">
        {t('chat.fieldOffBody')} {ask}
      </span>
    </button>
  )
}
