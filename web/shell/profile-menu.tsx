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
import { chooseLanguage } from '@/i18n/setup'
import { cn } from '@/lib/utils'
import { useSession } from '@/session/session-context'
import { useSignOut } from '@/session/use-sign-out'
import type { Destination } from '@/shell/destinations'
import { GlobeIcon, SignOutIcon } from '@/shell/icons'

interface ProfileMenuProps {
  /** The Settings place the menu links to, from the shell's destinations. */
  settings: Destination
  className?: string
}

/**
 * The signed-in person's initial, opening a menu that names whose account is
 * open on a shared device, then Settings, the language, and Sign out.
 */
export function ProfileMenu({ settings, className }: ProfileMenuProps) {
  const { t, i18n } = useTranslation()
  const { user, saveLanguage } = useSession()
  const { signOut, pending, error } = useSignOut()
  if (user === null) return null

  const current = i18n.language === 'vi' ? 'vi' : 'en'
  const other = current === 'vi' ? 'en' : 'vi'
  const role = t(
    user.role === 'admin' ? 'accounts.roleAdmin' : 'accounts.roleMember',
  )
  // Offline reads the person from the device, which never keeps a username.
  const subtitle = user.username === '' ? role : `${user.username} · ${role}`

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('shell.profileLabel', { name: user.displayName })}
        className={cn(
          'inline-flex size-target shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          className,
        )}
      >
        <AccountInitial name={user.displayName} className="size-target" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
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
        <DropdownMenuLinkItem closeOnClick render={<Link to={settings.path} />}>
          <settings.icon />
          {t(settings.labelKey)}
        </DropdownMenuLinkItem>
        <DropdownMenuItem
          onClick={() => {
            void chooseLanguage(other)
            void saveLanguage(other)
          }}
        >
          <GlobeIcon />
          {t('shell.profileLanguage', {
            name: t(current === 'vi' ? 'language.viName' : 'language.enName'),
          })}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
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
