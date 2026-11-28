import { ArrowLeftRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { AccountInitial } from '@/components/account-initial'
import { LanguageToggle } from '@/components/language-toggle'
import { cn } from '@/lib/utils'
import { useSession } from '@/session/session-context'
import { useSignOut } from '@/session/use-sign-out'
import {
  AccountsIcon,
  AssistantIcon,
  ChevronIcon,
  DownloadIcon,
  GlobeIcon,
  SignOutIcon,
  ThemeIcon,
} from '@/shell/icons'
import { PageHeader } from '@/shell/page-header'

import { AppearanceToggle } from './appearance-toggle'

// The divider sits on the list item, so a pressable row's rounded focus ring
// never bends it.
const divider = 'border-b-[1.5px] border-border'
const row = 'flex min-h-target items-center gap-4 py-3'
const rowIcon =
  'flex size-12 shrink-0 items-center justify-center rounded-md bg-muted'
const pressable =
  'w-full rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/** Later rows add their own rows here, such as the tutorial. */
export function SettingsPage() {
  const { t } = useTranslation()
  const { user, saveLanguage } = useSession()
  const { signOut, pending, error } = useSignOut()

  return (
    <>
      <PageHeader title={t('settings.title')} backTo="/" />
      {user !== null && (
        <div className="mb-4 flex items-center gap-4 rounded-xl border-[1.5px] border-border p-4">
          <AccountInitial name={user.displayName} className="size-14" />
          <div className="min-w-0">
            <p className="text-lg font-extrabold break-words">
              {user.displayName}
            </p>
            <p className="text-sm text-muted-foreground">
              {[
                // Offline reads the person from the device, which never
                // keeps a username.
                user.username === ''
                  ? null
                  : t('settings.username', { username: user.username }),
                t(
                  user.role === 'admin'
                    ? 'accounts.roleAdmin'
                    : 'accounts.roleMember',
                ),
                user.canChat ? t('accounts.canChat') : null,
              ]
                .filter((part) => part !== null)
                .join(' · ')}
            </p>
          </div>
        </div>
      )}
      <ul>
        <li className={cn(row, divider, 'flex-wrap')}>
          <span aria-hidden="true" className={rowIcon}>
            <GlobeIcon className="size-6" />
          </span>
          <span className="flex-1 text-base font-extrabold">
            {t('settings.language')}
          </span>
          <LanguageToggle
            onChange={(language) => void saveLanguage(language)}
          />
        </li>
        <li className={cn(row, divider, 'flex-wrap')}>
          <span aria-hidden="true" className={rowIcon}>
            <ThemeIcon className="size-6" />
          </span>
          <span className="flex-1 text-base font-extrabold">
            {t('settings.appearance')}
          </span>
          <AppearanceToggle />
        </li>
        <li className={divider}>
          <Link to="/settings/install" className={cn(row, pressable)}>
            <span aria-hidden="true" className={rowIcon}>
              <DownloadIcon className="size-6" />
            </span>
            <span className="flex-1 text-base font-extrabold">
              {t('settings.addToHomeScreen')}
            </span>
            <ChevronIcon className="size-6 text-muted-foreground" />
          </Link>
        </li>
        {user?.role === 'admin' && (
          <li className={divider}>
            <Link to="/admin/accounts" className={cn(row, pressable)}>
              <span aria-hidden="true" className={rowIcon}>
                <AccountsIcon className="size-6" />
              </span>
              <span className="flex-1 text-base font-extrabold">
                {t('settings.manageAccounts')}
              </span>
              <ChevronIcon className="size-6 text-muted-foreground" />
            </Link>
          </li>
        )}
        {user?.role === 'admin' && (
          <li className={divider}>
            <Link to="/admin/rates" className={cn(row, pressable)}>
              <span aria-hidden="true" className={rowIcon}>
                <ArrowLeftRight className="size-6" />
              </span>
              <span className="flex-1 text-base font-extrabold">
                {t('rates.title')}
              </span>
              <ChevronIcon className="size-6 text-muted-foreground" />
            </Link>
          </li>
        )}
        {user?.role === 'admin' && (
          <li className={divider}>
            <Link to="/admin/assistant" className={cn(row, pressable)}>
              <span aria-hidden="true" className={rowIcon}>
                <AssistantIcon className="size-6" />
              </span>
              <span className="flex-1 text-base font-extrabold">
                {t('settings.assistant')}
              </span>
              <ChevronIcon className="size-6 text-muted-foreground" />
            </Link>
          </li>
        )}
        <li className={divider}>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-busy={pending}
            className={cn(row, pressable)}
          >
            <span aria-hidden="true" className={rowIcon}>
              <SignOutIcon className="size-6" />
            </span>
            <span className="flex-1 text-base font-extrabold">
              {t(pending ? 'settings.signingOut' : 'settings.signOut')}
            </span>
          </button>
        </li>
      </ul>
      {error !== null && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-muted px-4 py-3 text-base"
        >
          {error}
        </p>
      )}
    </>
  )
}
