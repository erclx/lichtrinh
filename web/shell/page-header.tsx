import type { MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'

import { useMediaQuery } from '@/hooks/use-media-query'
import { BackIcon } from '@/shell/icons'

interface PageHeaderProps {
  title: string
  /**
   * The parent a drilled page's Back reaches when the app holds no history
   * to go back through, as after a deep link. Left out on a top-level page.
   */
  backTo?: string
  /**
   * Whether the sidebar lists this page, which hides Back from 1024 wide,
   * where the page is a destination rather than a step down from Settings.
   */
  inSidebar?: boolean
  /** The title row's controls, such as a view switch and the primary action. */
  action?: ReactNode
}

// A modified click opens the parent in a new tab, as any link does.
function isPlainClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

/**
 * Steps back to wherever the page was opened from, and to `parent` when the
 * app opened on this page, so Back never leaves the app.
 */
function BackLink({ parent }: { parent: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // The router keys the entry the app opened on as `default`, so any other
  // key means a step back stays inside the app.
  const hasHistory = useLocation().key !== 'default'

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    if (!hasHistory || !isPlainClick(event)) return
    event.preventDefault()
    void navigate(-1)
  }

  return (
    <Link
      to={parent}
      onClick={goBack}
      aria-label={t('shell.back')}
      className="inline-flex size-target shrink-0 items-center justify-center rounded-full bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <BackIcon className="h-4.5 w-2.5" />
    </Link>
  )
}

/** The one title row every page renders above its content. */
export function PageHeader({
  title,
  backTo,
  inSidebar = false,
  action,
}: PageHeaderProps) {
  const desktop = useMediaQuery('(min-width: 1024px)')
  const showBack = backTo !== undefined && !(inSidebar && desktop)

  return (
    // The controls drop under the title only where the two cannot share a
    // line, as at 320 wide or a large Text Size, so neither scrolls sideways.
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 pt-4 pb-3 min-[480px]:pt-6 min-[480px]:pb-4">
      <div className="flex min-w-0 flex-1 basis-48 items-center gap-2.5">
        {showBack && <BackLink parent={backTo} />}
        <h1 className="min-w-0 flex-1 font-heading text-2xl font-extrabold break-words">
          {title}
        </h1>
      </div>
      {action !== undefined && (
        <div className="ml-auto flex shrink-0 items-center gap-2">{action}</div>
      )}
    </div>
  )
}
