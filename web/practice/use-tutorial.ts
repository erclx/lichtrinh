import { TUTORIAL_STEPS } from '@shared/practice.ts'
import { useEffect } from 'react'

import {
  TUTORIAL_ACTS,
  type TutorialAct,
  usePractice,
} from './practice-context'
import { useEnterPractice } from './use-practice-nav'

/**
 * The act the coach points at now, which the shell rings on the control
 * carrying it, or null while no step is under way.
 */
export function useCoachedAct(): TutorialAct | null {
  const { on, coaching, step } = usePractice()
  if (!on || !coaching || step === null || step >= TUTORIAL_STEPS) return null
  return TUTORIAL_ACTS[step]
}

/**
 * Opens practice with the tutorial on an account's first visit with no real
 * trip, once alone, since entering writes the step and ends the null.
 */
export function useOpenTutorialFirst(noTrips: boolean) {
  const { on, step, stepRead } = usePractice()
  const enter = useEnterPractice()
  const due = noTrips && !on && stepRead && step === null
  useEffect(() => {
    if (due) enter({ tutorial: true })
  }, [due, enter])
}
