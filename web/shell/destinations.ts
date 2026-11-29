import type { Role } from '@shared/auth.ts'
import { ArrowLeftRight } from 'lucide-react'
import type { ComponentType, SVGProps } from 'react'

import {
  AccountsIcon,
  AssistantIcon,
  CalendarIcon,
  TodayIcon,
  TripsIcon,
} from '@/shell/icons'

export interface Destination {
  path: string
  labelKey:
    | 'nav.today'
    | 'nav.trips'
    | 'nav.calendar'
    | 'nav.accounts'
    | 'rates.title'
    | 'settings.assistant'
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /**
   * `main` holds the places everyone moves between, on every nav. `admin`
   * holds the admin's pages, which the desktop sidebar lists under its own
   * heading and Settings lists below 1024 wide.
   */
  group: 'main' | 'admin'
}

/**
 * Every place the shell links to. A screen row adds a destination here and
 * never as markup in `nav.tsx`.
 */
export const destinations: readonly Destination[] = [
  { path: '/', labelKey: 'nav.today', icon: TodayIcon, group: 'main' },
  { path: '/trips', labelKey: 'nav.trips', icon: TripsIcon, group: 'main' },
  {
    path: '/calendar',
    labelKey: 'nav.calendar',
    icon: CalendarIcon,
    group: 'main',
  },
  {
    path: '/admin/accounts',
    labelKey: 'nav.accounts',
    icon: AccountsIcon,
    group: 'admin',
  },
  {
    path: '/admin/rates',
    labelKey: 'rates.title',
    icon: ArrowLeftRight,
    group: 'admin',
  },
  {
    path: '/admin/assistant',
    labelKey: 'settings.assistant',
    icon: AssistantIcon,
    group: 'admin',
  },
]

/** The places a role may open, so a member is never shown an admin page. */
export function visibleDestinations(role: Role): Destination[] {
  return destinations.filter(
    (destination) => role === 'admin' || destination.group !== 'admin',
  )
}
