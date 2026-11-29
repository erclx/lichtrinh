import type { Entry } from '@shared/entries.ts'
import { useQueryClient } from '@tanstack/react-query'
import { CheckIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useUpdateEntry } from '@/calendar-data/mutations'
import { calendarKeys } from '@/calendar-data/queries'
import { Button } from '@/components/ui/button'
import { useOfferUndo } from '@/components/undo-context'
import { ApiFailure } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useOnline } from '@/offline/connection'
import { offlineReasonId } from '@/offline/offline-card'

interface EntryCheckProps {
  entry: Entry
  /** Whether the row reads done, by a tick or by the clock. */
  checked: boolean
}

function isConflict(error: unknown) {
  return error instanceof ApiFailure && error.code === 'edit_conflict'
}

function failureKey(error: unknown) {
  if (error instanceof ApiFailure && error.code === 'network') {
    return 'errors.network'
  }
  return 'errors.generic'
}

/**
 * The round check leading every day-list row and the now card, outside the
 * row's link, at the pointer's target size. A press stores
 * the opposite of what the row reads and shows at once, taking no second press
 * until the day reads past the version sent, which would conflict.
 */
export function EntryCheck({ entry, checked }: EntryCheckProps) {
  const { t } = useTranslation()
  const online = useOnline()
  const offerUndo = useOfferUndo()
  const client = useQueryClient()
  const update = useUpdateEntry()
  const [sent, setSent] = useState<{ version: number; done: boolean } | null>(
    null,
  )
  const waiting = sent !== null && sent.version === entry.version
  const shown = waiting ? sent.done : checked
  const label = shown
    ? t('day.uncheck', { title: entry.title })
    : t('day.check', { title: entry.title })

  function onPress() {
    if (!online || waiting) return
    const done = !checked
    setSent({ version: entry.version, done })
    update.mutate(
      { id: entry.id, version: entry.version, done },
      {
        onSuccess: ({ changeId }) => {
          const key = done ? 'undo.checked' : 'undo.unchecked'
          offerUndo(t(key, { title: entry.title }), changeId)
        },
        onError: (error) => {
          setSent(null)
          if (!isConflict(error)) return
          // The re-read can move the row, so the status bar carries the news.
          offerUndo(t('day.checkConflict'), null)
          void client.invalidateQueries({ queryKey: calendarKeys.all })
        },
      },
    )
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={onPress}
        aria-label={label}
        aria-busy={waiting}
        // Offline the circle waits like Add, and the card's sentence says why.
        disabled={!online}
        focusableWhenDisabled
        aria-describedby={online ? undefined : offlineReasonId}
        className="relative z-10 size-target rounded-full p-0 hover:bg-muted disabled:opacity-100"
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex size-7 items-center justify-center rounded-full border-[2.5px]',
            shown
              ? 'border-foreground bg-foreground text-background'
              : 'border-foreground/70 bg-card',
            !online && 'opacity-50',
          )}
        >
          {shown && <CheckIcon className="size-4" strokeWidth={3.5} />}
        </span>
      </Button>
      {update.isError && !isConflict(update.error) && (
        <p
          role="alert"
          className="relative z-10 col-span-full row-start-2 rounded-xl bg-muted px-4 py-3 text-base text-foreground"
        >
          {t(failureKey(update.error))}
        </p>
      )}
    </>
  )
}
