import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { AccountInitial } from '@/components/account-initial'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useSession } from '@/session/session-context'
import { useSignOut } from '@/session/use-sign-out'
import { ChevronIcon, SettingsIcon, SignOutIcon } from '@/shell/icons'

const focus =
  'outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background'

// The sidebar marks its icon-only width on the frame, so the block folds to
// its initial during a drag with no render.
const narrowLabel = 'in-data-nav-narrow:sr-only'

interface ProfileMenuProps {
  /**
   * `block` is the sidebar foot, naming the person and their role beside the
   * initial. `initial` is the round initial alone, at the rail foot and on
   * Today's phone title row, whose menu names the person instead.
   */
  variant: 'block' | 'initial'
  /** Where the menu opens, beside the rail's foot rather than below it. */
  side?: 'top' | 'right' | 'bottom'
  className?: string
}

/**
 * The initial on Today's title row, on a phone alone, where no nav foot
 * holds the account.
 */
export function PhoneAccount() {
  return <ProfileMenu variant="initial" className="min-[480px]:hidden" />
}

/**
 * Whose account is open on a shared device, opening a menu that holds
 * Settings and Sign out.
 */
export function ProfileMenu({
  variant,
  side = variant === 'block' ? 'top' : 'bottom',
  className,
}: ProfileMenuProps) {
  const { t } = useTranslation()
  const { user } = useSession()
  const { signOut, pending, error } = useSignOut()
  if (user === null) return null

  const role = t(
    user.role === 'admin' ? 'accounts.roleAdmin' : 'accounts.roleMember',
  )
  // Offline reads the person from the device, which never keeps a username.
  const subtitle = user.username === '' ? role : `${user.username} · ${role}`
  const label = t('shell.profileLabel', { name: user.displayName })

  return (
    <DropdownMenu>
      {variant === 'block' ? (
        <DropdownMenuTrigger
          aria-label={label}
          className={cn(
            'flex min-h-target w-full items-center gap-3 rounded-[--spacing(5.5)] px-2 py-1.5 text-left hover:bg-muted in-data-nav-narrow:justify-center in-data-nav-narrow:px-0',
            focus,
            className,
          )}
        >
          <AccountInitial name={user.displayName} className="size-10" />
          <span className={cn('min-w-0 flex-1', narrowLabel)}>
            <span className="block truncate font-extrabold">
              {user.displayName}
            </span>
            <span className="block truncate text-sm text-muted-foreground">
              {role}
            </span>
          </span>
          <ChevronIcon
            className={cn(
              'size-5 shrink-0 rotate-90 text-muted-foreground',
              'in-data-nav-narrow:hidden',
            )}
          />
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger
          aria-label={label}
          className={cn(
            'inline-flex size-target shrink-0 items-center justify-center rounded-full',
            focus,
            className,
          )}
        >
          <AccountInitial name={user.displayName} className="size-target" />
        </DropdownMenuTrigger>
      )}
      {/* Sized to its rows, so no row wraps, and held inside the gutter. */}
      <DropdownMenuContent
        side={side}
        align={side === 'bottom' ? 'end' : 'start'}
        className="w-max min-w-56"
      >
        {variant === 'initial' && (
          <>
            <div className="flex items-center gap-3 px-3 py-2">
              <AccountInitial name={user.displayName} className="size-10" />
              <div className="min-w-0">
                <p className="font-extrabold break-words">{user.displayName}</p>
                <p className="text-sm break-words text-muted-foreground">
                  {subtitle}
                </p>
              </div>
            </div>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLinkItem closeOnClick render={<Link to="/settings" />}>
          <SettingsIcon />
          {t('nav.settings')}
        </DropdownMenuLinkItem>
        {/* Kept open, so a failed attempt shows its reason here. */}
        <DropdownMenuItem
          closeOnClick={false}
          aria-busy={pending}
          onClick={() => void signOut()}
        >
          <SignOutIcon />
          {t(pending ? 'settings.signingOut' : 'settings.signOut')}
        </DropdownMenuItem>
        {error !== null && (
          <p role="alert" className="px-3 py-2 text-sm">
            {error}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
