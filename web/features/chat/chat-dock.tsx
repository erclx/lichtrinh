import { XIcon } from 'lucide-react'
import {
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { useTrips } from '@/calendar-data/queries'
import { LoadFailed } from '@/components/load-failed'
import { Button } from '@/components/ui/button'
import { chatForTrip, useChats, useStartChat } from '@/features/chat/chat-api'
import { StartFailed } from '@/features/chat/start-failed'
import { Thread } from '@/features/chat/thread'
import { useTripInView } from '@/features/chat/trip-in-view'
import { cn } from '@/lib/utils'
import { BackIcon, PlusIcon } from '@/shell/icons'

interface ChatDockProps {
  /**
   * `dock` is the column beside the page from 1024 wide, and `sheet` the
   * half sheet over the page from 480 to 1023.
   */
  variant: 'dock' | 'sheet'
  onClose: () => void
  id?: string
  /** The dock's resize grip on its left edge, which the sheet never takes. */
  grip?: ReactNode
  /** A press opened it, so a trip with no chat gets one rather than an offer. */
  pressed: boolean
}

const focusRing =
  'outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background'

interface ChatHeaderProps {
  title: string
  titleId?: string
  /** The page's own heading on the chat's page, and a section's in the panel. */
  level: 'h1' | 'h2'
  onClose: () => void
  closeRef?: Ref<HTMLButtonElement>
}

/**
 * A chat's head: a row going back to all chats with the close at its end,
 * then the chat's title across the full width, so a long one never squeezes
 * between the controls.
 */
export function ChatHeader({
  title,
  titleId,
  level,
  onClose,
  closeRef,
}: ChatHeaderProps) {
  const { t } = useTranslation()
  const Heading = level

  return (
    <div className="flex flex-col border-b-[1.5px] border-border">
      {/* Clears the 5px focus ring of each control from the panel's edges. */}
      <div className="flex items-center gap-1 px-2 pt-2 pb-1">
        <Link
          to="/chats"
          className={cn(
            'inline-flex min-h-target min-w-0 items-center gap-2 rounded-lg px-2.5 text-base font-extrabold [@media(hover:hover)]:hover:bg-muted',
            focusRing,
          )}
        >
          <BackIcon aria-hidden="true" className="h-4 w-2.5 shrink-0" />
          <span className="truncate">{t('chat.allChats')}</span>
        </Link>
        <span className="flex-1" />
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t('chat.close')}
          className={cn(
            'inline-flex size-target shrink-0 items-center justify-center rounded-full [@media(hover:hover)]:hover:bg-muted',
            focusRing,
          )}
        >
          <XIcon aria-hidden="true" className="size-6" strokeWidth={2.6} />
        </button>
      </div>
      <Heading
        id={titleId}
        className="px-4 pb-2.5 text-lg font-extrabold break-words"
      >
        {title}
      </Heading>
    </div>
  )
}

/**
 * The chat of the trip in view beside or over the page, under the chat's
 * head. Opened by a press on a trip with no chat, it starts one for it.
 */
export function ChatDock({
  variant,
  onClose,
  id,
  grip,
  pressed,
}: ChatDockProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const chats = useChats()
  const trips = useTrips()
  const start = useStartChat()
  const tripId = useTripInView()
  const sheet = variant === 'sheet'
  // The trip in view is unknown until the trips load, so nothing picks before.
  const picking = chats.isPending || trips.isPending
  const shown = picking ? null : chatForTrip(chats.data ?? [], tripId)
  const needsChat = !picking && chats.data !== undefined && shown === null
  const firstPick = useRef(true)
  const { mutate: startChat } = start

  // Only a pressed open's first pick starts one, so loads never fill the list.
  useEffect(() => {
    if (picking || !firstPick.current) return
    firstPick.current = false
    if (pressed && needsChat && tripId !== undefined) startChat(tripId)
  }, [picking, pressed, needsChat, tripId, startChat])

  // A pressed sheet takes focus, and the dock, there from load, takes none.
  useEffect(() => {
    if (sheet) closeRef.current?.focus()
  }, [sheet])

  function onKeyDown(event: KeyboardEvent) {
    if (sheet && event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    }
  }

  const body = picking ? (
    <p role="status" className="px-4 pt-3 text-base text-muted-foreground">
      {t('shell.loading')}
    </p>
  ) : chats.isError && chats.data === undefined ? (
    <div className="px-4 pt-3">
      <LoadFailed
        message={t('chat.listLoadFailed')}
        error={chats.error}
        onRetry={() => void chats.refetch()}
      />
    </div>
  ) : shown === null ? (
    <div className="flex flex-col gap-3 px-4 pt-3">
      {start.isPending ? (
        <p role="status" className="text-base text-muted-foreground">
          {t('shell.loading')}
        </p>
      ) : (
        <>
          <p className="text-base text-muted-foreground">
            {t('chat.emptyBody')}
          </p>
          {start.isError && <StartFailed error={start.error} />}
          <Button
            className="w-full"
            onClick={() => start.mutate(tripId)}
            aria-disabled={start.isPending}
          >
            <PlusIcon aria-hidden="true" />
            {t('chat.newChat')}
          </Button>
        </>
      )}
    </div>
  ) : (
    <Thread key={shown.id} chatId={shown.id} layout="panel" />
  )

  const content = (
    <>
      {sheet && (
        <span
          aria-hidden="true"
          className="mx-auto mt-2 h-1.5 w-12 shrink-0 rounded-full bg-border"
        />
      )}
      <ChatHeader
        title={shown?.title ?? t('chat.untitled')}
        titleId={titleId}
        level="h2"
        onClose={onClose}
        closeRef={closeRef}
      />
      {body}
    </>
  )

  if (sheet) {
    return (
      <section
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        className="fixed inset-x-0 bottom-0 left-28 z-30 flex h-[min(72svh,760px)] flex-col rounded-t-2xl border-t-[1.5px] border-border bg-background text-foreground shadow-[0_-12px_32px_rgb(0_0_0/0.14)]"
      >
        {content}
      </section>
    )
  }

  return (
    <aside
      id={id}
      aria-labelledby={titleId}
      className="sticky top-0 flex h-svh w-(--chat-width) shrink-0 flex-col border-l-[1.5px] border-border bg-background"
    >
      {grip}
      {content}
    </aside>
  )
}
