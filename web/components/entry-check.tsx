import type { Entry } from '@shared/entries.ts'
import { useQueryClient } from '@tanstack/react-query'
import { CheckIcon } from 'lucide-react'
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

function failureKey(error: unknown) {
  if (!(error instanceof ApiFailure)) return 'errors.generic'
  if (error.code === 'network') return 'errors.network'
  if (error.code === 'edit_conflict') return 'entries.editConflict'
  return 'errors.generic'
}

/**
 * The round check beside a day-list row, a control of its own rather than
 * part of the row's link. A press stores the opposite of what the row reads,
 * so a row the clock finished unticks to `false`. Its error sits on a grid
 * row of its own under the row it belongs to.
 */
export function EntryCheck({ entry, checked }: EntryCheckProps) {
  const { t } = useTranslation()
  const online = useOnline()
  const offerUndo = useOfferUndo()
  const client = useQueryClient()
  const update = useUpdateEntry()
  const label = checked
    ? t('day.uncheck', { title: entry.title })
    : t('day.check', { title: entry.title })

  function onPress() {
    if (!online || update.isPending) return
    const done = !checked
    update.mutate(
      { id: entry.id, version: entry.version, done },
      {
        onSuccess: ({ changeId }) => {
          const key = done ? 'undo.checked' : 'undo.unchecked'
          offerUndo(t(key, { title: entry.title }), changeId)
        },
        onError: (error) => {
          // A stale version refuses every later press, so read the day again.
          if (error instanceof ApiFailure && error.code === 'edit_conflict') {
            void client.invalidateQueries({ queryKey: calendarKeys.all })
          }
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
        aria-busy={update.isPending}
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
            checked
              ? 'border-foreground bg-foreground text-background'
              : 'border-foreground/70 bg-card',
            !online && 'opacity-50',
          )}
        >
          {checked && <CheckIcon className="size-4" strokeWidth={3.5} />}
        </span>
      </Button>
      {update.isError && (
        <p
          role="alert"
          className="relative z-10 col-span-full rounded-xl bg-muted px-4 py-3 text-base text-foreground"
        >
          {t(failureKey(update.error))}
        </p>
      )}
    </>
  )
}
