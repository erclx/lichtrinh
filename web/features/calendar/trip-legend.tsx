import type { Trip } from '@shared/trips.ts'
import { CheckIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { formatDateSpan } from '@/i18n/format'
import { useLanguage } from '@/i18n/use-language'
import { cn } from '@/lib/utils'

import { tripHue } from './trip-tone'

interface TripLegendProps {
  /** The trips touching the period shown, hidden ones included. */
  trips: Trip[]
  hidden: ReadonlySet<string>
  /** Where a trip's name leads, being its first date with the trip shown. */
  jumpHref: (trip: Trip) => string
  onToggle: (trip: Trip, shown: boolean) => void
}

/**
 * One card listing the period's trips, each with its swatch, a name opening
 * its first date, and a tick that shows or hides it, several at once.
 */
export function TripLegend({
  trips,
  hidden,
  jumpHref,
  onToggle,
}: TripLegendProps) {
  const { t } = useTranslation()
  const language = useLanguage()

  if (trips.length === 0) return null

  return (
    <ul
      aria-label={t('calendar.tripsLabel')}
      className="flex flex-col divide-y-[1.5px] divide-border rounded-3xl border-[1.5px] border-border bg-card text-card-foreground"
    >
      {trips.map((trip) => (
        <li key={trip.id} className="flex items-center gap-3 pr-1 pl-4">
          <span
            aria-hidden="true"
            className={cn('size-3.5 flex-none rounded-xs', tripHue(trip.color))}
          />
          <Link
            to={jumpHref(trip)}
            className="flex min-h-target min-w-0 flex-1 flex-wrap content-center items-baseline gap-x-2 rounded-lg py-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="min-w-0 font-extrabold break-words">
              {trip.name}
            </span>
            <span className="text-sm text-muted-foreground">
              {formatDateSpan(trip.startsOn, trip.endsOn, language)}
            </span>
          </Link>
          <label className="relative flex size-target flex-none items-center justify-center">
            <input
              type="checkbox"
              checked={!hidden.has(trip.id)}
              onChange={(event) => onToggle(trip, event.target.checked)}
              aria-label={t('calendar.showTrip', { trip: trip.name })}
              className="peer size-7 appearance-none rounded-lg border-2 border-foreground outline-none checked:border-primary checked:bg-primary focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <CheckIcon
              aria-hidden="true"
              strokeWidth={3.5}
              className="pointer-events-none absolute hidden size-4 text-primary-foreground peer-checked:block"
            />
          </label>
        </li>
      ))}
    </ul>
  )
}
