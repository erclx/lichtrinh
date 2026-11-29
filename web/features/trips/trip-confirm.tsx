import { AlertDialog } from '@base-ui/react/alert-dialog'

import { Button } from '@/components/ui/button'

interface TripConfirmProps {
  open: boolean
  title: string
  body: string
  confirm: string
  cancel: string
  /** The confirm's label while the request runs. */
  pending: string
  isPending: boolean
  /** The failure to show above the confirm, or null while there is none. */
  error: string | null
  onConfirm: () => void
  onClose: () => void
}

/**
 * The trip's confirm, laid out as the entry's delete sheet is, for a delete
 * or a save that shifts every entry. The confirm takes the foreground ink, so
 * it reads by its label rather than by red.
 */
export function TripConfirm({
  open,
  title,
  body,
  confirm,
  cancel,
  pending,
  isPending,
  error,
  onConfirm,
  onClose,
}: TripConfirmProps) {
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-foreground/40" />
        <AlertDialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-4 rounded-t-2xl bg-popover p-6 pb-[max(24px,env(safe-area-inset-bottom))] text-popover-foreground outline-none min-[480px]:inset-x-auto min-[480px]:top-1/2 min-[480px]:bottom-auto min-[480px]:left-1/2 min-[480px]:w-[440px] min-[480px]:-translate-x-1/2 min-[480px]:-translate-y-1/2 min-[480px]:rounded-2xl">
          <AlertDialog.Title className="font-heading text-xl font-extrabold break-words">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="text-base text-muted-foreground">
            {body}
          </AlertDialog.Description>
          {error !== null && (
            <p role="alert" className="rounded-xl bg-muted px-4 py-3 text-base">
              {error}
            </p>
          )}
          <Button onClick={onConfirm} aria-busy={isPending} className="w-full">
            {isPending ? pending : confirm}
          </Button>
          <AlertDialog.Close
            render={
              <Button variant="ghost" className="w-full bg-muted">
                {cancel}
              </Button>
            }
          />
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
