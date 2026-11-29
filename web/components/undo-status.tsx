import { XIcon } from 'lucide-react'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import { useUndo } from '@/calendar-data/mutations'
import {
  type OfferUndo,
  OfferUndoContext,
  UndoDockContext,
} from '@/components/undo-context'
import { ApiFailure } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useOnline } from '@/offline/connection'
import { usePracticeMode, useToastHeld } from '@/practice/practice-context'
import { useHold } from '@/update/holds'

interface Notice {
  /** What changed, already worded, such as `Deleted “Lunch”`. */
  message: string
  /** The change Undo reverses, or null once there is nothing to undo. */
  changeId: string | null
  /** Generated once per notice, so a retried undo answers the stored one. */
  undoId: string
  /** Bumped on every new notice, so the timer restarts for it. */
  serial: number
}

const showMs = 6_000

/**
 * Holds the one status naming the last change with its Undo above the routes,
 * so it outlives a move, in the dock's slot or else at the page's foot.
 */
export function UndoProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null)
  // A notice from one side of practice would undo a change on the other.
  const practice = usePracticeMode()
  const [noticeMode, setNoticeMode] = useState(practice)
  if (noticeMode !== practice) {
    setNoticeMode(practice)
    setNotice(null)
  }
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const dock = useMemo(() => ({ shown: notice !== null, setSlot }), [notice])

  const offer = useCallback<OfferUndo>((message, changeId) => {
    setNotice((current) => ({
      message,
      changeId,
      undoId: crypto.randomUUID(),
      serial: (current?.serial ?? 0) + 1,
    }))
  }, [])

  return (
    <OfferUndoContext value={offer}>
      <UndoDockContext value={dock}>
        {children}
        <UndoStatus notice={notice} onChange={setNotice} slot={slot} />
      </UndoDockContext>
    </OfferUndoContext>
  )
}

interface UndoStatusProps {
  notice: Notice | null
  onChange: (next: Notice | null) => void
  /** The dock's slot, or null where no shell gives one. */
  slot: HTMLElement | null
}

function undoFailureKey(error: unknown) {
  if (!(error instanceof ApiFailure)) return 'errors.generic' as const
  if (error.code === 'undo_conflict') return 'undo.conflict' as const
  if (error.code === 'already_undone') return 'undo.alreadyUndone' as const
  if (error.code === 'network') return 'errors.network' as const
  return 'errors.generic' as const
}

/**
 * The status itself, a dark card. It hides after six seconds, waits while a
 * pointer rests on it or focus sits inside it, and never takes focus, so it
 * interrupts no typing.
 */
function UndoStatus({ notice, onChange, slot }: UndoStatusProps) {
  const { t } = useTranslation()
  const undo = useUndo()
  const online = useOnline()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  // The tutorial's undo step points at the toast, so it waits for the press.
  const coached = useToastHeld()
  const held = hovered || focused || undo.isPending || coached
  // Its Undo would go with a reload, and a notice lasts only seconds.
  useHold(notice !== null)

  useEffect(() => {
    if (notice === null || held) return
    const timer = setTimeout(() => onChange(null), showMs)
    return () => clearTimeout(timer)
  }, [notice, held, onChange])

  // Offline the Undo stays, saying it waits, so it still works once back.
  function undoLabel() {
    if (!online) return t('offline.needsConnection')
    return undo.isPending ? t('undo.undoing') : t('undo.undo')
  }

  function runUndo() {
    if (notice === null || notice.changeId === null || !online) return
    const { changeId, undoId } = notice
    undo.mutate(
      { changeId, undoId },
      {
        onSuccess: () =>
          onChange({ ...notice, message: t('undo.undone'), changeId: null }),
        onError: (error) =>
          onChange({
            ...notice,
            message: t(undoFailureKey(error)),
            // A lost answer can be asked again under the same undo id.
            changeId:
              error instanceof ApiFailure && error.code === 'network'
                ? changeId
                : null,
          }),
      },
    )
  }

  const status = (
    <div
      role="status"
      className={cn(
        'pointer-events-none flex justify-center',
        // Where no dock gives a slot, it stands where the field would.
        slot === null &&
          'fixed inset-x-4 bottom-[max(--spacing(4),env(safe-area-inset-bottom))] z-40',
      )}
    >
      {notice !== null && (
        <div
          key={notice.serial}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="pointer-events-auto flex min-h-13 w-full max-w-[520px] items-center gap-2 rounded-xl bg-foreground py-1.5 pr-1.5 pl-5 text-base font-bold text-background shadow-lg"
        >
          <span className="min-w-0 flex-1 break-words">{notice.message}</span>
          {notice.changeId !== null && (
            <button
              type="button"
              onClick={runUndo}
              data-tutorial-target="undo"
              aria-disabled={undo.isPending || !online}
              className={cn(
                'inline-flex min-h-target shrink-0 items-center rounded-lg px-3 font-extrabold whitespace-nowrap underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-background',
                !online && 'cursor-not-allowed',
              )}
            >
              {undoLabel()}
            </button>
          )}
          <button
            type="button"
            aria-label={t('undo.dismiss')}
            onClick={() => onChange(null)}
            className="inline-flex size-target shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-background"
          >
            <XIcon aria-hidden="true" className="size-6" strokeWidth={2.6} />
          </button>
        </div>
      )}
    </div>
  )

  return slot === null ? status : createPortal(status, slot)
}
