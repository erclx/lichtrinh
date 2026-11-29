import { Fragment, type ReactNode, type Ref, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'

import { useTrips } from '@/calendar-data/queries'
import { BrandMark } from '@/components/brand-mark'
import { inListOrder } from '@/features/trips/trip-order'
import { useNow } from '@/hooks/use-now'
import { cn } from '@/lib/utils'
import type { Destination } from '@/shell/destinations'
import { SidebarIcon } from '@/shell/icons'
import { ProfileMenu } from '@/shell/profile-menu'

const current =
  'aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground'
const focus =
  'outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset'

// The frame marks a narrow sidebar during a drag as well as at rest, so the
// icon-only form follows the pointer with no render.
const narrowRow = 'in-data-nav-narrow:flex-col in-data-nav-narrow:pl-0'
const narrowLink = 'in-data-nav-narrow:justify-center in-data-nav-narrow:px-0'
const narrowLabel = 'in-data-nav-narrow:sr-only'

// A trip is a step under Trips, so it lights on the muted fill and leaves the
// full fill to the place it sits under.
const subCurrent =
  'aria-[current=page]:bg-muted aria-[current=page]:text-foreground'
const subLink =
  'flex min-h-target items-center rounded-[--spacing(5.5)] pr-3 pl-15 text-base font-bold text-muted-foreground hover:text-foreground'

// Enough to hold the trips under way and coming up while Calendar and the
// admin group stay in view.
const sidebarTrips = 5

function SidebarLink({
  destination: { path, labelKey, icon: Icon },
  narrow,
}: {
  destination: Destination
  narrow: boolean
}) {
  const { t } = useTranslation()

  return (
    <NavLink
      to={path}
      end={path === '/'}
      title={narrow ? t(labelKey) : undefined}
      className={cn(
        'flex min-h-target shrink-0 items-center gap-3.5 rounded-[--spacing(5.5)] px-4.5 text-base font-extrabold text-muted-foreground hover:text-foreground',
        narrowLink,
        current,
        focus,
      )}
    >
      <Icon className="size-6.5 shrink-0" />
      <span className={cn('min-w-0 truncate', narrowLabel)}>{t(labelKey)}</span>
    </NavLink>
  )
}

/**
 * The trips under Trips, under way or next first, with a row to the whole
 * list past five. The icon-only sidebar has no room for names, so it drops
 * them.
 */
function SidebarTrips() {
  const { t } = useTranslation()
  const now = useNow()
  const trips = useTrips()
  if (trips.data === undefined || trips.data.length === 0) return null
  const ordered = inListOrder(trips.data, now)

  return (
    <ul className="-mt-1 flex shrink-0 flex-col gap-0.5 in-data-nav-narrow:hidden">
      {ordered.slice(0, sidebarTrips).map(({ trip }) => (
        <li key={trip.id}>
          <NavLink
            to={`/trips/${encodeURIComponent(trip.id)}`}
            className={cn(subLink, subCurrent, focus)}
          >
            <span className="min-w-0 truncate">{trip.name}</span>
          </NavLink>
        </li>
      ))}
      {ordered.length > sidebarTrips && (
        <li>
          <Link to="/trips" className={cn(subLink, focus)}>
            <span className="min-w-0 truncate">
              {t('shell.allTrips', { count: ordered.length })}
            </span>
          </Link>
        </li>
      )}
    </ul>
  )
}

interface SidebarProps {
  id: string
  destinations: Destination[]
  onHide: () => void
  hideRef: Ref<HTMLButtonElement>
  /** Whether the width at rest is icon-only, which titles each place. */
  narrow: boolean
  /** The resize grip on the right edge. */
  grip: ReactNode
}

/**
 * The desktop nav, from 1024 wide, which a person can hide and resize. Its
 * width comes from the frame's `--nav-width`.
 */
export function Sidebar({
  id,
  destinations,
  onHide,
  hideRef,
  narrow,
  grip,
}: SidebarProps) {
  const { t } = useTranslation()
  const adminId = useId()
  const main = destinations.filter(({ group }) => group === 'main')
  const admin = destinations.filter(({ group }) => group === 'admin')

  return (
    <nav
      id={id}
      aria-label={t('nav.label')}
      className="sticky top-0 hidden h-svh w-(--nav-width) shrink-0 flex-col gap-2 border-r-[1.5px] border-border p-3 lg:flex"
    >
      <div
        className={cn(
          'flex min-h-target items-center gap-2.5 pl-2 pb-3',
          narrowRow,
        )}
      >
        <BrandMark className="size-8.5 shrink-0" />
        <span
          className={cn(
            'min-w-0 truncate font-heading text-lg font-extrabold whitespace-nowrap',
            narrowLabel,
          )}
        >
          {t('app.name')}
        </span>
        <button
          ref={hideRef}
          type="button"
          onClick={onHide}
          aria-label={t('nav.hide')}
          className={cn(
            'ml-auto flex size-target shrink-0 items-center justify-center rounded-full bg-muted in-data-nav-narrow:ml-0',
            focus,
          )}
        >
          <SidebarIcon className="size-6" />
        </button>
      </div>
      {/* The places scroll on their own, so a long trip list never pushes
          the account off the foot. */}
      <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 pb-2">
        {main.map((destination) => (
          <Fragment key={destination.path}>
            <SidebarLink destination={destination} narrow={narrow} />
            {destination.path === '/trips' && <SidebarTrips />}
          </Fragment>
        ))}
        {admin.length > 0 && (
          <div
            role="group"
            aria-labelledby={adminId}
            className="flex flex-col gap-2 pt-3"
          >
            <p
              id={adminId}
              className="px-4.5 text-sm font-extrabold tracking-wide text-muted-foreground uppercase in-data-nav-narrow:sr-only"
            >
              {t('shell.adminGroup')}
            </p>
            {admin.map((destination) => (
              <SidebarLink
                key={destination.path}
                destination={destination}
                narrow={narrow}
              />
            ))}
          </div>
        )}
      </div>
      <div className="border-t-[1.5px] border-border pt-2">
        <ProfileMenu variant="block" />
      </div>
      {grip}
    </nav>
  )
}

/**
 * What stands for a hidden desktop nav, the mark and the control that brings
 * the nav back, so no bar runs across the page to hold it.
 */
export function HiddenNav({
  onShow,
  showRef,
}: {
  onShow: () => void
  showRef: Ref<HTMLButtonElement>
}) {
  const { t } = useTranslation()

  return (
    <div className="sticky top-0 hidden h-svh shrink-0 flex-col items-center gap-3 px-2 py-3 lg:flex">
      <BrandMark className="size-8.5" />
      <button
        ref={showRef}
        type="button"
        onClick={onShow}
        aria-label={t('nav.show')}
        className={cn(
          'flex size-target shrink-0 items-center justify-center rounded-full bg-muted',
          focus,
        )}
      >
        <SidebarIcon className="size-6" />
      </button>
    </div>
  )
}

/** The tablet rail, from 480 to 1023 wide, with the mark alone on top. */
export function Rail({ destinations }: { destinations: Destination[] }) {
  const { t } = useTranslation()

  return (
    <nav
      aria-label={t('nav.label')}
      className="sticky top-0 hidden h-svh w-28 shrink-0 flex-col items-stretch gap-2 border-r-[1.5px] border-border px-2 py-3 min-[480px]:flex lg:hidden"
    >
      <div className="flex min-h-14 items-center justify-center pb-3">
        <BrandMark className="size-8.5" />
      </div>
      {destinations.map(({ path, labelKey, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          end={path === '/'}
          className={cn(
            'flex min-h-19 flex-col items-center justify-center gap-1 rounded-[--spacing(5.5)] px-1 py-2 text-center text-sm leading-tight font-extrabold text-muted-foreground hover:text-foreground',
            current,
            focus,
          )}
        >
          <Icon className="size-7 shrink-0" />
          {t(labelKey)}
        </NavLink>
      ))}
      <div className="mt-auto flex justify-center">
        <ProfileMenu variant="initial" side="right" />
      </div>
    </nav>
  )
}

/** The phone tabs, under 480 wide, kept at the bottom of the screen. */
export function Tabs({ destinations }: { destinations: Destination[] }) {
  const { t } = useTranslation()

  return (
    <nav
      aria-label={t('nav.label')}
      className="sticky bottom-0 flex gap-2 bg-background px-3 pt-2 pb-[max(--spacing(3.5),env(safe-area-inset-bottom))] min-[480px]:hidden"
    >
      {destinations.map(({ path, labelKey, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          end={path === '/'}
          className={cn(
            'flex h-19 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[--spacing(5.5)] text-sm leading-tight font-extrabold text-muted-foreground',
            current,
            focus,
          )}
        >
          <Icon className="size-7 shrink-0" />
          <span className="max-w-full truncate px-1">{t(labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  )
}
