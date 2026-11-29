import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { calendarKeys } from '@/calendar-data/queries'
import { Button } from '@/components/ui/button'
import { useOfferUndo } from '@/components/undo-context'
import { chatKeys } from '@/features/chat/chat-api'
import { ApiFailure } from '@/lib/api'

import { resetPractice } from './practice-api'

interface ResetSheetProps {
  open: boolean
  onClose: () => void
}

function failureKey(error: unknown) {
  return error instanceof ApiFailure && error.code === 'network'
    ? 'errors.network'
    : 'errors.generic'
}

/**
 * Confirms putting the practice trip back to how it began, since a reset
 * clears its history with it and leaves nothing to undo.
 */
export function ResetSheet({ open, onClose }: ResetSheetProps) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const offerUndo = useOfferUndo()
  const reset = useMutation({
    mutationFn: resetPractice,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: calendarKeys.all })
      void client.invalidateQueries({ queryKey: chatKeys.all })
      offerUndo(t('practice.resetDone'), null)
      onClose()
    },
  })

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset.reset()
          onClose()
        }
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-foreground/40" />
        <AlertDialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-4 rounded-t-2xl bg-popover p-6 pb-[max(24px,env(safe-area-inset-bottom))] text-popover-foreground outline-none min-[480px]:inset-x-auto min-[480px]:top-1/2 min-[480px]:bottom-auto min-[480px]:left-1/2 min-[480px]:w-[440px] min-[480px]:-translate-x-1/2 min-[480px]:-translate-y-1/2 min-[480px]:rounded-2xl">
          <AlertDialog.Title className="font-heading text-xl font-extrabold break-words">
            {t('practice.resetTitle')}
          </AlertDialog.Title>
          <AlertDialog.Description className="text-base text-muted-foreground">
            {t('practice.resetBody')}
          </AlertDialog.Description>
          {reset.isError && (
            <p role="alert" className="rounded-xl bg-muted px-4 py-3 text-base">
              {t(failureKey(reset.error))}
            </p>
          )}
          <Button
            onClick={() => {
              if (!reset.isPending) reset.mutate()
            }}
            aria-busy={reset.isPending}
            className="w-full"
          >
            {reset.isPending
              ? t('practice.resetting')
              : t('practice.resetConfirm')}
          </Button>
          <AlertDialog.Close
            render={
              <Button variant="ghost" className="w-full bg-muted">
                {t('practice.keep')}
              </Button>
            }
          />
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
