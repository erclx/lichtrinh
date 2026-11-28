import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

/**
 * The first grapheme of a name in upper case, so a letter written with a
 * combining tone mark keeps its mark.
 */
function initialOf(name: string, language: string): string {
  const [first] = new Intl.Segmenter(language, { granularity: 'grapheme' })
    .segment(name)
    [Symbol.iterator]()
  return first?.segment.toLocaleUpperCase(language) ?? ''
}

interface AccountInitialProps {
  name: string
  className?: string
}

/**
 * The round initial on the muted fill that stands for a person in the
 * accounts list, the profile menu, and the Settings card. Hidden from
 * assistive tech, since the name always sits beside it or labels its button.
 */
export function AccountInitial({ name, className }: AccountInitialProps) {
  const { i18n } = useTranslation()
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-extrabold',
        className,
      )}
    >
      {initialOf(name, i18n.language)}
    </span>
  )
}
