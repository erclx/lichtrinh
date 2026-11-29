import type { User } from '@shared/auth.ts'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'

import { AccountInitial } from '@/components/account-initial'
import { Button, buttonVariants } from '@/components/ui/button'
import { listAccounts } from '@/features/accounts/accounts-api'
import { BackupDownload } from '@/features/accounts/backup-download'
import { useSession } from '@/session/session-context'
import { ChevronIcon, PlusIcon } from '@/shell/icons'
import { PageHeader } from '@/shell/page-header'

type Load =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'ready'; accounts: User[] }

function useAccounts() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    listAccounts().then(
      (accounts) => {
        if (live) setLoad({ state: 'ready', accounts })
      },
      () => {
        if (live) setLoad({ state: 'failed' })
      },
    )
    return () => {
      live = false
    }
  }, [attempt])

  function retry() {
    setLoad({ state: 'loading' })
    setAttempt((count) => count + 1)
  }

  return { load, retry }
}

/** The create page's "reset that account" link names its account here. */
function resetRequestOf(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) return null
  const value = (state as { resetUsername?: unknown }).resetUsername
  return typeof value === 'string' ? value : null
}

/** Every account as a row opening its own page, where its actions live. */
export function AccountsPage() {
  const { t } = useTranslation()
  const { user } = useSession()
  const { load, retry } = useAccounts()
  const location = useLocation()
  const navigate = useNavigate()
  // Read once, since the entry is cleared so a reload never reopens it.
  const [requested] = useState(() => resetRequestOf(location.state))

  const carriesRequest = resetRequestOf(location.state) !== null
  useEffect(() => {
    if (carriesRequest) void navigate('.', { replace: true, state: null })
  }, [carriesRequest, navigate])

  const requestedAccount =
    requested === null || load.state !== 'ready'
      ? undefined
      : load.accounts.find(
          ({ username, id }) => username === requested && id !== user?.id,
        )

  // The reset lives on the account's page, so the link's request goes there.
  if (requestedAccount !== undefined) {
    return <Navigate to={requestedAccount.id} state={{ reset: true }} replace />
  }

  return (
    <>
      <PageHeader
        title={t('accounts.title')}
        backTo="/settings"
        inSidebar
        action={
          <Link to="new" className={buttonVariants()}>
            <PlusIcon />
            {t('accounts.newAccount')}
          </Link>
        }
      />

      {load.state === 'loading' && (
        <p role="status" className="text-base text-muted-foreground">
          {t('accounts.loading')}
        </p>
      )}

      {load.state === 'failed' && (
        <div
          role="alert"
          className="flex flex-col items-start gap-4 rounded-xl bg-muted p-4"
        >
          <p className="text-base">{t('accounts.loadFailed')}</p>
          <Button onClick={retry}>{t('shell.retry')}</Button>
        </div>
      )}

      {load.state === 'ready' && load.accounts.length === 0 && (
        <p className="text-base text-muted-foreground">{t('accounts.empty')}</p>
      )}

      {load.state === 'ready' && load.accounts.length > 0 && (
        <ul>
          {load.accounts.map((account) => {
            const own = account.id === user?.id
            const subtitle = [
              t(
                account.role === 'admin'
                  ? 'accounts.roleAdmin'
                  : 'accounts.roleMember',
              ),
              account.canChat ? t('accounts.canChat') : null,
              own ? t('accounts.you') : null,
            ]
              .filter((part) => part !== null)
              .join(' · ')
            return (
              <li key={account.id} className="border-b-[1.5px] border-border">
                <Link
                  to={account.id}
                  aria-label={t('accounts.editLabel', {
                    name: account.displayName,
                  })}
                  aria-describedby={`account-${account.id}-subtitle`}
                  className="flex min-h-16 items-center gap-4 rounded-xl px-1 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <AccountInitial name={account.displayName} />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold break-words">
                      {account.displayName}
                    </p>
                    <p
                      id={`account-${account.id}-subtitle`}
                      className="text-sm text-muted-foreground"
                    >
                      {subtitle}
                    </p>
                  </div>
                  <ChevronIcon className="size-6 shrink-0" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {load.state !== 'loading' && <BackupDownload />}
    </>
  )
}
