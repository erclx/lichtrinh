import { RotateCcwIcon } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { AccountInitial } from '@/components/account-initial'
import { LanguageToggle } from '@/components/language-toggle'
import { useMediaQuery } from '@/hooks/use-media-query'
import { cn } from '@/lib/utils'
import { usePractice } from '@/practice/practice-context'
import { ResetSheet } from '@/practice/reset-sheet'
import { useEnterPractice } from '@/practice/use-practice-nav'
import { useSession } from '@/session/session-context'
import { useSignOut } from '@/session/use-sign-out'
import { visibleDestinations } from '@/shell/destinations'
import {
  ChevronIcon,
  DownloadIcon,
  GlobeIcon,
  SignOutIcon,
  ThemeIcon,
  TodayIcon,
  TripsIcon,
} from '@/shell/icons'
import { PageHeader } from '@/shell/page-header'

import { AppearanceToggle } from './appearance-toggle'

// Rows sit in one card per group, divided between rows, so a pressable row's
// rounded focus ring sits inside the card's edge.
const card =
  'overflow-hidden rounded-xl border-[1.5px] border-border bg-card text-card-foreground'
const divider = 'border-b-[1.5px] border-border last:border-b-0'
const row = 'flex min-h-target items-center gap-4 px-4 py-3'
const rowIcon =
  'flex size-10 shrink-0 items-center justify-center rounded-md bg-muted'
const rowLabel = 'text-base font-extrabold'
const pressable =
  'w-full text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset'

function Group({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2
        id={id}
        className="px-1 text-sm font-extrabold tracking-wide text-muted-foreground uppercase"
      >
        {label}
      </h2>
      <ul className={card}>{children}</ul>
    </section>
  )
}

/**
 * The person's card, Preferences with the tutorial and the practice trip,
 * the admin's pages below 1024 wide where no sidebar lists them, and Sign
 * out on its own at the end.
 */
export function SettingsPage() {
  const { t } = useTranslation()
  const { user, saveLanguage } = useSession()
  const { signOut, pending, error } = useSignOut()
  const desktop = useMediaQuery('(min-width: 1024px)')
  const practice = usePractice()
  const enterPractice = useEnterPractice()
  const [resetOpen, setResetOpen] = useState(false)
  const admin =
    user?.role === 'admin' && !desktop
      ? visibleDestinations('admin').filter(({ group }) => group === 'admin')
      : []

  return (
    <>
      <PageHeader title={t('settings.title')} backTo="/" />
      <div className="flex flex-col gap-6">
        {user !== null && (
          <div className={cn(card, 'flex items-center gap-4 p-4')}>
            <AccountInitial name={user.displayName} className="size-14" />
            <div className="min-w-0">
              <p className="text-lg font-extrabold break-words">
                {user.displayName}
              </p>
              <p className="text-sm text-muted-foreground">
                {[
                  // Offline reads the device, which keeps no username.
                  user.username === ''
                    ? null
                    : t('settings.username', { username: user.username }),
                  t(
                    user.role === 'admin'
                      ? 'accounts.roleAdmin'
                      : 'accounts.roleMember',
                  ),
                ]
                  .filter((part) => part !== null)
                  .join(' · ')}
              </p>
            </div>
          </div>
        )}

        <Group label={t('shell.preferencesGroup')}>
          <li className={cn(row, divider, 'flex-wrap')}>
            <span aria-hidden="true" className={rowIcon}>
              <GlobeIcon className="size-6" />
            </span>
            <span className={cn(rowLabel, 'mr-auto whitespace-nowrap')}>
              {t('settings.language')}
            </span>
            <LanguageToggle
              onChange={(language) => void saveLanguage(language)}
            />
          </li>
          {/* The label keeps its line and the switch drops beneath it where
              the two cannot share one, as on a phone. */}
          <li className={cn(row, divider, 'flex-wrap')}>
            <span aria-hidden="true" className={rowIcon}>
              <ThemeIcon className="size-6" />
            </span>
            <span className={cn(rowLabel, 'mr-auto whitespace-nowrap')}>
              {t('settings.appearance')}
            </span>
            <AppearanceToggle />
          </li>
          <li className={divider}>
            <Link to="/settings/install" className={cn(row, pressable)}>
              <span aria-hidden="true" className={rowIcon}>
                <DownloadIcon className="size-6" />
              </span>
              <span className={cn(rowLabel, 'flex-1')}>
                {t('settings.addToHomeScreen')}
              </span>
              <ChevronIcon className="size-6 text-muted-foreground" />
            </Link>
          </li>
          <li className={divider}>
            <button
              type="button"
              onClick={() => enterPractice({ tutorial: true })}
              className={cn(row, pressable)}
            >
              <span aria-hidden="true" className={rowIcon}>
                <TodayIcon className="size-6" />
              </span>
              <span className={cn(rowLabel, 'flex-1')}>
                {t('practice.replay')}
              </span>
              <ChevronIcon className="size-6 text-muted-foreground" />
            </button>
          </li>
          <li className={divider}>
            {practice.on ? (
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className={cn(row, pressable)}
              >
                <span aria-hidden="true" className={rowIcon}>
                  <RotateCcwIcon className="size-6" strokeWidth={2.2} />
                </span>
                <span className={cn(rowLabel, 'flex-1')}>
                  {t('practice.reset')}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => enterPractice({ tutorial: false })}
                className={cn(row, pressable)}
              >
                <span aria-hidden="true" className={rowIcon}>
                  <TripsIcon className="size-6" />
                </span>
                <span className={cn(rowLabel, 'flex-1')}>
                  {t('practice.open')}
                </span>
                <ChevronIcon className="size-6 text-muted-foreground" />
              </button>
            )}
          </li>
        </Group>
        <ResetSheet open={resetOpen} onClose={() => setResetOpen(false)} />

        {admin.length > 0 && (
          <Group label={t('shell.adminGroup')}>
            {admin.map(({ path, labelKey, icon: Icon }) => (
              <li key={path} className={divider}>
                <Link to={path} className={cn(row, pressable)}>
                  <span aria-hidden="true" className={rowIcon}>
                    <Icon className="size-6" />
                  </span>
                  <span className={cn(rowLabel, 'flex-1')}>{t(labelKey)}</span>
                  <ChevronIcon className="size-6 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </Group>
        )}

        <div className={card}>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-busy={pending}
            className={cn(row, pressable)}
          >
            <span aria-hidden="true" className={rowIcon}>
              <SignOutIcon className="size-6" />
            </span>
            <span className={cn(rowLabel, 'flex-1')}>
              {t(pending ? 'settings.signingOut' : 'settings.signOut')}
            </span>
          </button>
        </div>
        {error !== null && (
          <p role="alert" className="rounded-xl bg-muted px-4 py-3 text-base">
            {error}
          </p>
        )}
      </div>
    </>
  )
}
