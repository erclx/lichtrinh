import type { Trip } from '@shared/trips.ts'
import { CheckIcon, ListFilterIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuCheckboxItemIndicator,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

import { tripHue } from './trip-tone'

interface TripFilterProps {
  /** Every trip, in start order, hidden ones included. */
  trips: Trip[]
  hidden: ReadonlySet<string>
  onToggle: (trip: Trip, shown: boolean) => void
}

/**
 * The Trips button in the title row, counting the trips shown, whose menu
 * ticks each trip on or off with its swatch. It opens over the page, so a
 * tick never moves the grid under it.
 */
export function TripFilter({ trips, hidden, onToggle }: TripFilterProps) {
  const { t } = useTranslation()
  const shown = trips.filter((trip) => !hidden.has(trip.id)).length

  if (trips.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          buttonVariants({ variant: 'secondary' }),
          'size-target px-0 min-[480px]:w-auto min-[480px]:px-5',
        )}
      >
        <ListFilterIcon aria-hidden="true" className="size-6" />
        {/* The count reads on every width, shown from 480px. */}
        <span className="sr-only min-[480px]:not-sr-only">
          {t('calendar.filter', { count: shown })}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={t('calendar.tripsLabel')}>
        <DropdownMenuGroup>
          {trips.map((trip) => (
            <DropdownMenuCheckboxItem
              key={trip.id}
              checked={!hidden.has(trip.id)}
              onCheckedChange={(checked) => onToggle(trip, checked)}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'size-3.5 flex-none rounded-xs',
                  tripHue(trip.color),
                )}
              />
              <span className="min-w-0 flex-1 break-words">{trip.name}</span>
              <span
                aria-hidden="true"
                className="flex size-6 flex-none items-center justify-center rounded-md border-2 border-foreground in-data-checked:border-primary in-data-checked:bg-primary"
              >
                <DropdownMenuCheckboxItemIndicator>
                  <CheckIcon
                    strokeWidth={3.5}
                    className="size-4 text-primary-foreground"
                  />
                </DropdownMenuCheckboxItemIndicator>
              </span>
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
