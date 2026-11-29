import type { TutorialStep } from '@shared/practice.ts'
import { tutorialStep } from '@shared/practice.ts'
import { createContext, useCallback, useContext } from 'react'

/** The act each tutorial step waits on, in step order. */
export const TUTORIAL_ACTS = ['add', 'undo', 'talk', 'check'] as const
export type TutorialAct = (typeof TUTORIAL_ACTS)[number]

export const practiceKeys = {
  tutorial: () => ['practice', 'tutorial'] as const,
}

/**
 * The mutation keys whose success counts as a tutorial act, set on the
 * calendar writes in `web/calendar-data/mutations.ts`.
 */
export const actMutationKeys = {
  add: ['calendar', 'create-entry'],
  undo: ['calendar', 'undo'],
  check: ['calendar', 'update-entry'],
} as const

export interface PracticeValue {
  /** Whether the app shows the account's practice trip in place of the shared plan. */
  on: boolean
  /** Where leaving practice returns to, being the page it was entered from. */
  returnTo: string
  /** Whether the tutorial's coach shows over practice this visit. */
  coaching: boolean
  /** How many steps the account has passed, null before it ever opened. */
  step: TutorialStep | null
  /** Whether `step` came from the API, so a null means never opened. */
  stepRead: boolean
  enter: (options: { returnTo: string; tutorial: boolean }) => void
  /** Leaves practice and answers where to go back to. */
  exit: () => string
  /** Hides the coach and keeps practice on. */
  stopCoaching: () => void
  setStep: (step: TutorialStep) => void
}

const off: PracticeValue = {
  on: false,
  returnTo: '/',
  coaching: false,
  step: null,
  stepRead: false,
  enter: () => undefined,
  exit: () => '/',
  stopCoaching: () => undefined,
  setStep: () => undefined,
}

export const PracticeContext = createContext<PracticeValue>(off)

export function usePractice(): PracticeValue {
  return useContext(PracticeContext)
}

/** Whether reads show the practice trip, false outside a provider. */
export function usePracticeMode(): boolean {
  return useContext(PracticeContext).on
}

/**
 * Reports a send to the assistant, which moves the talk step on. A chat send
 * streams outside the mutation cache, so it reports here.
 */
export function useReportTalk(): () => void {
  const { on, coaching, step, setStep } = useContext(PracticeContext)
  return useCallback(() => {
    if (on && coaching && step !== null && TUTORIAL_ACTS[step] === 'talk') {
      setStep(tutorialStep.parse(step + 1))
    }
  }, [on, coaching, step, setStep])
}

/** Whether the undo toast waits, as it does while step 2 points at it. */
export function useToastHeld(): boolean {
  const { on, coaching, step } = useContext(PracticeContext)
  return on && coaching && step !== null && TUTORIAL_ACTS[step] === 'undo'
}
