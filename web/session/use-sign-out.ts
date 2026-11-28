import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { ApiFailure } from '@/lib/api'
import { useSession } from '@/session/session-context'

/**
 * Signs the person out and moves to Today, holding the pending flag and the
 * error a failed attempt shows, for every place that offers Sign out.
 */
export function useSignOut() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { signOut } = useSession()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await signOut()
      // Today, so whoever signs in next on this device starts there.
      void navigate('/', { replace: true })
    } catch (failure) {
      setError(
        t(
          failure instanceof ApiFailure && failure.code === 'network'
            ? 'errors.network'
            : 'errors.generic',
        ),
      )
      setPending(false)
    }
  }

  return { signOut: run, pending, error }
}
