import { useTranslation } from 'react-i18next'

import { useExitPractice } from './use-practice-nav'

/**
 * The bar above every page while practice is on, saying changes here stay
 * off the real plan, with Exit back to where practice began.
 */
export function PracticeBar() {
  const { t } = useTranslation()
  const exit = useExitPractice()
  return (
    <div className="flex items-center gap-3 bg-muted-foreground px-gutter py-2 text-sm font-extrabold text-background min-[480px]:px-gutter-tablet lg:px-gutter-desktop">
      <p className="min-w-0 flex-1 break-words">{t('practice.bar')}</p>
      <button
        type="button"
        onClick={exit}
        className="inline-flex min-h-target shrink-0 items-center rounded-lg bg-background px-4 text-base font-extrabold text-foreground outline-none hover:bg-background/90 focus-visible:ring-3 focus-visible:ring-background/60 focus-visible:ring-offset-2 focus-visible:ring-offset-muted-foreground"
      >
        {t('practice.exit')}
      </button>
    </div>
  )
}
