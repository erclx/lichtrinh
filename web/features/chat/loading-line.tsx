import { LoaderCircleIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Says the assistant's model is still loading, above the message box. */
export function LoadingLine() {
  const { t } = useTranslation()

  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm font-bold text-foreground"
    >
      <LoaderCircleIcon
        aria-hidden="true"
        className="size-4 shrink-0 motion-safe:animate-spin"
        strokeWidth={2.6}
      />
      {t('chat.loading')}
    </p>
  )
}
