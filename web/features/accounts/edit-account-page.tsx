import type { Language, Role, User } from '@shared/auth.ts'
import type { UpdateUserRequest } from '@shared/users.ts'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useParams } from 'react-router'

import { Button } from '@/components/ui/button'
import {
  AccountChoices,
  DisplayNameField,
} from '@/features/accounts/account-fields'
import {
  listAccounts,
  resetPassword,
  updateAccount,
} from '@/features/accounts/accounts-api'
import {
  type DisplayNameError,
  displayNameError,
} from '@/features/accounts/display-name'
import { PasswordOnce } from '@/features/accounts/password-once'
import { ResetConfirm } from '@/features/accounts/reset-confirm'
import { useLeave } from '@/hooks/use-leave'
import { ApiFailure } from '@/lib/api'
import { useSession } from '@/session/session-context'
import { useSignOut } from '@/session/use-sign-out'
import { NotFoundPage } from '@/shell/not-found-page'
import { PageHeader } from '@/shell/page-header'

type Load =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'ready'; account: User | undefined }

// The list, since a family holds a handful of accounts and a read route for
// one would be a second contract nobody else needs.
function useAccount(id: string) {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    listAccounts().then(
      (accounts) => {
        if (live) {
          setLoad({
            state: 'ready',
            account: accounts.find((account) => account.id === id),
          })
        }
      },
      () => {
        if (live) setLoad({ state: 'failed' })
      },
    )
    return () => {
      live = false
    }
  }, [id, attempt])

  function retry() {
    setLoad({ state: 'loading' })
    setAttempt((count) => count + 1)
  }

  return { load, retry }
}

/** The Accounts redirect from the create page's reset link asks for it. */
function asksReset(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as { reset?: unknown }).reset === true
  )
}

export function EditAccountPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const { load, retry } = useAccount(id)
  const { user: self } = useSession()
  const location = useLocation()
  const navigate = useNavigate()
  // Read once, since the entry is cleared so a reload never reopens it.
  const [resetAsked] = useState(() => asksReset(location.state))
  const [shown, setShown] = useState<{
    name: string
    password: string
  } | null>(null)

  const carriesRequest = asksReset(location.state)
  useEffect(() => {
    if (carriesRequest) void navigate('.', { replace: true, state: null })
  }, [carriesRequest, navigate])

  if (load.state === 'ready' && load.account === undefined) {
    return <NotFoundPage />
  }

  if (shown !== null) {
    return (
      <PasswordOnce
        title={t('accounts.resetTitle')}
        name={shown.name}
        password={shown.password}
        onDone={() => setShown(null)}
      />
    )
  }

  return (
    <>
      <PageHeader title={t('accounts.editTitle')} backTo="/admin/accounts" />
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
      {load.state === 'ready' && load.account !== undefined && (
        <>
          <EditAccountForm key={load.account.id} account={load.account} />
          {load.account.id === self?.id ? (
            <OwnSignOut />
          ) : (
            <ResetAction
              account={load.account}
              openAtStart={resetAsked}
              onReset={(password) =>
                setShown({ name: load.account?.displayName ?? '', password })
              }
            />
          )}
        </>
      )}
    </>
  )
}

const actionClass =
  'h-auto min-h-target w-full py-3 whitespace-normal bg-muted text-foreground'

/** Sign out, on the admin's own page, beside the account menu's. */
function OwnSignOut() {
  const { t } = useTranslation()
  const { signOut, pending, error } = useSignOut()
  return (
    <section className="flex flex-col gap-3 border-t-[1.5px] border-border pt-5 mt-6">
      <Button
        variant="ghost"
        onClick={() => void signOut()}
        aria-busy={pending}
        className={actionClass}
      >
        {t(pending ? 'settings.signingOut' : 'settings.signOut')}
      </Button>
      {error !== null && (
        <p role="alert" className="rounded-xl bg-muted px-4 py-3 text-base">
          {error}
        </p>
      )}
    </section>
  )
}

interface ResetActionProps {
  account: User
  /** Opens the confirm on arrival, as the create page's reset link asks. */
  openAtStart: boolean
  onReset: (password: string) => void
}

/** Reset password, asking first since it signs the person out everywhere. */
function ResetAction({ account, openAtStart, onReset }: ResetActionProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(openAtStart)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onConfirm() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      const password = await resetPassword(account.id)
      setOpen(false)
      onReset(password)
    } catch (failure) {
      setError(
        t(
          failure instanceof ApiFailure && failure.code === 'network'
            ? 'errors.network'
            : 'errors.generic',
        ),
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="flex flex-col gap-3 border-t-[1.5px] border-border pt-5 mt-6">
      <Button
        variant="ghost"
        onClick={() => {
          setError(null)
          setOpen(true)
        }}
        className={actionClass}
      >
        {t('accounts.resetPassword')}
      </Button>
      <ResetConfirm
        name={open ? account.displayName : null}
        pending={pending}
        error={error}
        onConfirm={() => void onConfirm()}
        onCancel={() => setOpen(false)}
      />
    </section>
  )
}

function EditAccountForm({ account }: { account: User }) {
  const { t } = useTranslation()
  const leave = useLeave()
  const { user: self } = useSession()
  const ids = useId()
  const own = account.id === self?.id
  const [displayName, setDisplayName] = useState(account.displayName)
  const [role, setRole] = useState<Role>(account.role)
  const [canChat, setCanChat] = useState(account.canChat)
  // A never-picked language shows as vi and is sent only once changed.
  const shownLanguage = account.language ?? 'vi'
  const [language, setLanguage] = useState<Language>(shownLanguage)
  const [nameError, setNameError] = useState<DisplayNameError | undefined>()
  const [roleError, setRoleError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const displayNameRef = useRef<HTMLInputElement>(null)

  function changes(name: string): UpdateUserRequest {
    const changed: UpdateUserRequest = {}
    if (name !== account.displayName) changed.displayName = name
    if (!own && role !== account.role) changed.role = role
    // An admin reads as chatting, so a demotion sends the choice now shown.
    const demoted = changed.role === 'member' && account.role === 'admin'
    if (canChat !== account.canChat || demoted) changed.canChat = canChat
    if (language !== shownLanguage) changed.language = language
    return changed
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const name = displayName.trim()
    const error = displayNameError(name)
    setNameError(error)
    setRoleError(null)
    setSubmitError(null)
    if (error !== undefined) return displayNameRef.current?.focus()

    const changed = changes(name)
    if (Object.keys(changed).length === 0) {
      return leave('/admin/accounts')
    }
    setPending(true)
    try {
      await updateAccount(account.id, changed)
      leave('/admin/accounts')
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.code === 'last_admin') {
        setRoleError(t('accounts.lastAdmin'))
      } else {
        setSubmitError(
          t(
            failure instanceof ApiFailure && failure.code === 'network'
              ? 'errors.network'
              : 'errors.generic',
          ),
        )
      }
      setPending(false)
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      <DisplayNameField
        idPrefix={ids}
        value={displayName}
        error={nameError}
        inputRef={displayNameRef}
        onChange={(value) => {
          setDisplayName(value)
          if (displayNameError(value.trim()) === undefined) {
            setNameError(undefined)
          }
        }}
      />

      <div className="flex flex-col gap-2">
        <p className="text-sm leading-none font-extrabold">
          {t('accounts.username')}
        </p>
        <p className="text-base">
          {account.username}
          <span className="block text-sm text-muted-foreground">
            {t('accounts.usernameFixed')}
          </span>
        </p>
      </div>

      <AccountChoices
        idPrefix={ids}
        role={role}
        canChat={canChat}
        language={language}
        onRole={(next) => {
          setRole(next)
          setRoleError(null)
        }}
        onCanChat={setCanChat}
        onLanguage={setLanguage}
        roleFixed={own}
        roleError={roleError}
      />

      {submitError !== null && (
        <p role="alert" className="rounded-xl bg-muted px-4 py-3 text-base">
          {submitError}
        </p>
      )}

      <Button
        type="submit"
        aria-busy={pending}
        className="h-auto min-h-target w-full py-3 whitespace-normal"
      >
        {t(pending ? 'accounts.saving' : 'accounts.save')}
      </Button>
    </form>
  )
}
