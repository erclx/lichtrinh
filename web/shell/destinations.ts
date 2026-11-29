import type { Role } from '@shared/auth.ts'
import type { ComponentType, SVGProps } from 'react'

import { AccountsIcon, CalendarIcon, TodayIcon, TripsIcon } from '@/shell/icons'

export interface Destination {
  path: string
  labelKey: 'nav.today' | 'nav.trips' | 'nav.calendar' | 'nav.accounts'
  icon: ComponentType<SVGProps<SVGSVGElement>>
  adminOnly: boolean
}

/**
 * Every place the shell links to. A screen row adds a destination here and
 * never as markup in `nav.tsx`.
 */
export const destinations: readonly Destination[] = [
  {
    path: '/',
    labelKey: 'nav.today',
    icon: TodayIcon,
    adminOnly: false,
  },
  {
    path: '/trips',
    labelKey: 'nav.trips',
    icon: TripsIcon,
    adminOnly: false,
  },
  {
    path: '/calendar',
    labelKey: 'nav.calendar',
    icon: CalendarIcon,
    adminOnly: false,
  },
  {
    path: '/admin/accounts',
    labelKey: 'nav.accounts',
    icon: AccountsIcon,
    adminOnly: true,
  },
]

export function visibleDestinations(role: Role): Destination[] {
  return destinations.filter(
    (destination) => role === 'admin' || !destination.adminOnly,
  )
}
