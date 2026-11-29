import { TUTORIAL_STEPS, tutorialStep } from '@shared/practice.ts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { useSession } from '@/session/session-context'

import { readTutorialStep, writeTutorialStep } from './practice-api'
import {
  actMutationKeys,
  PracticeContext,
  practiceKeys,
  type PracticeValue,
  TUTORIAL_ACTS,
} from './practice-context'

interface Stored {
  userId: string
  returnTo: string
  coaching: boolean
}

const storageKey = 'lichtrinh.practice'

// Kept for the visit, so a reload stays in practice. Storage can throw in a
// private window, where practice still holds until the page goes.
function readStored(): Stored | null {
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (raw === null) return null
    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'userId' in parsed &&
      typeof parsed.userId === 'string' &&
      'returnTo' in parsed &&
      typeof parsed.returnTo === 'string' &&
      'coaching' in parsed &&
      typeof parsed.coaching === 'boolean'
    ) {
      return {
        userId: parsed.userId,
        returnTo: parsed.returnTo,
        coaching: parsed.coaching,
      }
    }
    return null
  } catch {
    return null
  }
}

function writeStored(stored: Stored | null) {
  try {
    if (stored === null) sessionStorage.removeItem(storageKey)
    else sessionStorage.setItem(storageKey, JSON.stringify(stored))
  } catch {
    // Practice still holds for this page.
  }
}

/**
 * Holds practice mode, the tutorial's progress, and the acts that move it.
 * Above the router, so the undo toast reads it, while the pages move with
 * the hooks below.
 */
export function PracticeProvider({ children }: { children: ReactNode }) {
  const { user, status } = useSession()
  const client = useQueryClient()
  const [stored, setStored] = useState(readStored)
  const active = stored !== null && stored.userId === user?.id ? stored : null

  const tutorial = useQuery({
    queryKey: practiceKeys.tutorial(),
    queryFn: readTutorialStep,
    // A remembered person offline reads nothing, so no answer clears the card.
    enabled: status === 'signed-in',
  })
  const { mutate: saveStep } = useMutation({
    mutationFn: writeTutorialStep,
    onMutate: (step) => client.setQueryData(practiceKeys.tutorial(), step),
  })
  const step = tutorial.data ?? null

  const save = useCallback((next: Stored | null) => {
    writeStored(next)
    setStored(next)
  }, [])

  const value = useMemo<PracticeValue>(
    () => ({
      on: active !== null,
      returnTo: active?.returnTo ?? '/',
      coaching: active?.coaching === true,
      step,
      stepRead: tutorial.isSuccess,
      enter: ({ returnTo, tutorial: coach }) => {
        if (user === null) return
        save({
          userId: user.id,
          // Re-entering keeps the first page, so leaving lands where it began.
          returnTo: active?.returnTo ?? returnTo,
          coaching: coach,
        })
        if (coach) saveStep(0)
      },
      exit: () => {
        const back = active?.returnTo ?? '/'
        save(null)
        return back
      },
      stopCoaching: () => {
        if (active !== null) save({ ...active, coaching: false })
      },
      setStep: (next) => saveStep(next),
    }),
    [active, step, tutorial.isSuccess, user, save, saveStep],
  )

  const current =
    active?.coaching === true && step !== null && step < TUTORIAL_STEPS
      ? TUTORIAL_ACTS[step]
      : null

  // A write the step waits on moves it on, whichever screen made it.
  useEffect(() => {
    if (current === null || current === 'talk' || step === null) return
    const key = actMutationKeys[current]
    return client.getMutationCache().subscribe((event) => {
      if (event.type !== 'updated') return
      const { mutation } = event
      if (mutation.state.status !== 'success') return
      if (
        JSON.stringify(mutation.options.mutationKey) !== JSON.stringify(key)
      ) {
        return
      }
      if (current === 'check' && !isCheck(mutation.state.variables)) return
      saveStep(tutorialStep.parse(step + 1))
    })
  }, [client, current, step, saveStep])

  return <PracticeContext value={value}>{children}</PracticeContext>
}

function isCheck(variables: unknown) {
  return (
    typeof variables === 'object' &&
    variables !== null &&
    'done' in variables &&
    typeof variables.done === 'boolean'
  )
}
