import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { formatLongDate, formatMonthName, formatWeekday } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'

/** How many days the strip reaches back and ahead of the open day. */
const stripReach = { back: 4, ahead: 11 } as const

const dayMs = 86_400_000

function addDays(date: string, count: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + count * dayMs)
    .toISOString()
    .slice(0, 10)
}

/** The strip's days around `date`, re-centering on each pick. */
function stripDays(date: string): string[] {
  const count = stripReach.back + 1 + stripReach.ahead
  return Array.from({ length: count }, (_, index) =>
    addDays(date, index - stripReach.back),
  )
}

interface DayStripProps {
  /** The open day, which the strip centers on. */
  date: string
  /** The date the dot marks, in the zone the page reads its clock in. */
  today: string
  /** Whether a day falls in a trip, else it draws dashed. */
  inTrip: (date: string) => boolean
  /** Where a day leads, which swaps the day in place rather than drilling. */
  dayHref: (date: string) => string
  /** Where Today's pill returns, absent on a page with no way home. */
  todayHref?: string
}

const arrowClass =
  'hidden size-target flex-none items-center justify-center rounded-full bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50 min-[480px]:flex'

/**
 * A continuous run of days with faded edges, the open one centered. A pick
 * replaces the address, so Back leaves the page rather than stepping days.
 */
export function DayStrip({
  date,
  today,
  inTrip,
  dayHref,
  todayHref,
}: DayStripProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const scrollerRef = useRef<HTMLUListElement>(null)
  const selectedRef = useRef<HTMLAnchorElement>(null)
  const days = stripDays(date)

  // Centered before paint, on first render and after every pick, without
  // scrolling the page the way scrollIntoView would.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    const selected = selectedRef.current
    if (scroller === null || selected === null) return
    scroller.scrollLeft =
      selected.offsetLeft - (scroller.clientWidth - selected.offsetWidth) / 2
  }, [date])

  return (
    <nav aria-label={t('day.daysLabel')} className="flex flex-col gap-1.5 pb-4">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <span className="text-sm font-extrabold text-muted-foreground">
          {formatMonthName(Number(date.slice(5, 7)), language)}
        </span>
        {todayHref !== undefined && date !== today && (
          <Link
            to={todayHref}
            replace
            className="relative inline-flex h-9 items-center rounded-full bg-muted px-4 text-sm font-extrabold outline-none after:absolute after:-inset-y-1.5 after:inset-x-0 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t('day.today')}
          </Link>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Link
          to={dayHref(addDays(date, -1))}
          replace
          aria-label={t('day.previousDay')}
          className={arrowClass}
        >
          <ChevronLeftIcon aria-hidden="true" className="size-6" />
        </Link>
        <ul
          ref={scrollerRef}
          className="relative -mx-gutter flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto px-gutter py-1 [mask-image:linear-gradient(90deg,transparent,#000_2.5rem,#000_calc(100%_-_2.5rem),transparent)] [scrollbar-width:none] min-[480px]:mx-0 min-[480px]:px-1"
        >
          {days.map((day) => {
            const selected = day === date
            const outside = !inTrip(day)
            return (
              <li key={day} className="flex-none snap-center">
                <Link
                  ref={selected ? selectedRef : undefined}
                  to={dayHref(day)}
                  replace
                  aria-current={selected ? 'date' : undefined}
                  aria-label={formatLongDate(day, language)}
                  className={cn(
                    'relative flex h-18 w-16 flex-col items-center justify-center rounded-lg border-[1.5px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    selected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : outside
                        ? 'border-dashed border-border text-muted-foreground'
                        : 'border-border bg-secondary text-secondary-foreground',
                  )}
                >
                  <span className="text-sm font-bold">
                    {formatWeekday(day, language)}
                  </span>
                  <span className="text-lg font-extrabold">
                    {Number(day.slice(8))}
                  </span>
                  {day === today && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1.5 size-1.5 rounded-full bg-current"
                    />
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
        <Link
          to={dayHref(addDays(date, 1))}
          replace
          aria-label={t('day.nextDay')}
          className={arrowClass}
        >
          <ChevronRightIcon aria-hidden="true" className="size-6" />
        </Link>
      </div>
    </nav>
  )
}
