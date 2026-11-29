import type { Trip } from '@shared/trips.ts'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import {
  formatMonthName,
  formatMonthTitle,
  weekdayInitials,
} from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'

import type { CalendarDay } from './calendar-range'
import { monthWeeks } from './calendar-range'
import { tripHue } from './trip-tone'

interface YearGridProps {
  year: number
  /** The trips shown, hidden ones left out. */
  trips: Trip[]
  today: string
  monthHref: (firstOfMonth: string) => string
}

const months = Array.from({ length: 12 }, (_, index) => index + 1)

// English initials repeat, as in M T W T, so each column keys its head.
const weekdayColumns = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

function firstOf(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}-01`
}

// A date one trip ends and the next starts splits its bar in two halves.
function DayCell({ day, today }: { day: CalendarDay; today: string }) {
  if (!day.inMonth) return <span />
  const split = day.trips.length > 1
  return (
    <span
      className={cn(
        'relative flex h-8 items-center justify-center rounded-md pb-1 tabular-nums',
        day.date === today && 'ring-2 ring-foreground',
      )}
    >
      {Number(day.date.slice(8))}
      {day.trips.slice(0, 2).map((onDay, index) => (
        <span
          key={onDay.trip.id}
          className={cn(
            'absolute bottom-0.5 h-1 rounded-full',
            tripHue(onDay.trip.color),
            !split && 'inset-x-0.5',
            split && index === 0 && 'right-1/2 left-0.5',
            split && index === 1 && 'right-0.5 left-1/2',
          )}
        />
      ))}
    </span>
  )
}

/**
 * Twelve small months, each a link opening it in Month, with each shown
 * trip's days underlined in its hue. A year holding today scrolls to the
 * current month, since the phone stacks the months two across.
 */
export function YearGrid({ year, trips, today, monthHref }: YearGridProps) {
  const { t } = useTranslation()
  const language = useLanguage()
  const current = useRef<HTMLAnchorElement>(null)
  const thisMonth = today.slice(0, 7)
  const initials = weekdayInitials(language)

  useEffect(() => {
    // Centered, since the bottom edge sits under the Talk bar on a phone.
    current.current?.scrollIntoView?.({ block: 'center' })
  }, [year])

  return (
    <div className="@container flex flex-col gap-3">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-4 @md:grid-cols-3 @md:gap-x-6 @md:gap-y-6 @4xl:grid-cols-4">
        {months.map((month) => {
          const first = firstOf(year, month)
          const weeks = monthWeeks(first, trips)
          const names = new Map<string, string>()
          for (const day of weeks.flat()) {
            if (!day.inMonth) continue
            for (const { trip } of day.trips) names.set(trip.id, trip.name)
          }
          const label = [
            formatMonthTitle(year, month, language),
            ...names.values(),
          ].join(', ')
          return (
            <li key={month}>
              <Link
                ref={first.slice(0, 7) === thisMonth ? current : undefined}
                to={monthHref(first)}
                aria-label={label}
                className="flex flex-col gap-2 rounded-xl p-1 @md:p-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="text-sm font-extrabold">
                  {formatMonthName(month, language)}
                </span>
                <span
                  aria-hidden="true"
                  className="grid grid-cols-7 gap-y-1 text-xs font-semibold tracking-tighter @md:text-sm @md:font-bold @md:tracking-normal"
                >
                  {initials.map((initial, column) => (
                    <span
                      key={weekdayColumns[column]}
                      className="text-center text-xs font-extrabold text-muted-foreground"
                    >
                      {initial}
                    </span>
                  ))}
                  {weeks.flat().map((day) => (
                    <DayCell key={day.date} day={day} today={today} />
                  ))}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="px-1 text-sm text-muted-foreground">
        {t('calendar.openMonthHint')}
      </p>
    </div>
  )
}
