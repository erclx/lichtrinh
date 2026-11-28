import { PlaneIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useTrips } from '@/calendar-data/queries'
import { cn } from '@/lib/utils'

/**
 * Names the trip a chat plans, since each chat stays bound to the trip it
 * started on. Shows nothing until the trips load, or for a trip since
 * deleted, whose chat the trip-gone card already explains.
 */
export function TripLine({
  tripId,
  className,
}: {
  tripId: string | undefined
  className?: string
}) {
  const { t } = useTranslation()
  const trips = useTrips()
  const trip = trips.data?.find((each) => each.id === tripId)
  if (trip === undefined) return null

  return (
    <p
      className={cn(
        'flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground',
        className,
      )}
    >
      {t('chat.tripLine')}
      <span className="inline-flex min-w-0 items-center gap-1.5 rounded-xs border-[1.5px] border-border bg-secondary px-2 py-0.5 font-extrabold break-words text-secondary-foreground">
        <PlaneIcon
          aria-hidden="true"
          className="size-4 shrink-0"
          strokeWidth={2.6}
        />
        {trip.name}
      </span>
    </p>
  )
}
