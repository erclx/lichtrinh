import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useParams } from 'react-router'

import { useThread } from '@/features/chat/chat-api'
import { ChatHeader } from '@/features/chat/chat-dock'
import { Thread } from '@/features/chat/thread'
import { historyDepth } from '@/hooks/use-leave'
import { ApiFailure } from '@/lib/api'
import { useSession } from '@/session/session-context'
import { NotFoundPage } from '@/shell/not-found-page'

/**
 * One chat as a page, which a phone opens from the docked field and any
 * width reaches by its address, with a row back to all chats and a close.
 */
export function ThreadPage() {
  const { user } = useSession()
  const { chatId = '' } = useParams()
  return user?.canChat === true ? (
    <ThreadScreen key={chatId} chatId={chatId} />
  ) : (
    <NotFoundPage />
  )
}

/** The screen the docked field opened this chat from, kept through a reload. */
function openedFrom(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return null
  }
  return typeof state.from === 'string' && state.from.startsWith('/')
    ? state.from
    : null
}

function ThreadScreen({ chatId }: { chatId: string }) {
  const { t } = useTranslation()
  const thread = useThread(chatId)
  const navigate = useNavigate()
  const { state } = useLocation()
  const from = openedFrom(state)

  // The field pushed this page right after its screen, so a step back
  // returns there. A chat reached by its address closes to Today.
  function close() {
    if (from !== null && historyDepth() > 0) {
      void navigate(-1)
      return
    }
    void navigate(from ?? '/', { replace: true })
  }

  if (thread.error instanceof ApiFailure && thread.error.code === 'not_found') {
    return <NotFoundPage />
  }

  return (
    // Fills the screen above the foot padding, keeping the composer low.
    <div className="flex min-h-[calc(100svh-var(--spacing)*6)] flex-col">
      <ChatHeader
        title={thread.data?.chat.title ?? t('chat.untitled')}
        level="h1"
        onClose={close}
      />
      <div className="flex flex-1 flex-col pt-2">
        <Thread chatId={chatId} layout="page" />
      </div>
    </div>
  )
}
