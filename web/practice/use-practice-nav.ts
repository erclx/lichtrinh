import { useLocation, useNavigate } from 'react-router'

import { usePractice } from './practice-context'

/**
 * Enters practice from the page in view, opening Today on the practice trip,
 * which is under way, with the tutorial's coach when `tutorial` is set.
 */
export function useEnterPractice() {
  const { enter } = usePractice()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  return ({ tutorial }: { tutorial: boolean }) => {
    enter({ returnTo: `${pathname}${search}`, tutorial })
    void navigate('/')
  }
}

/** Leaves practice for the page it was entered from. */
export function useExitPractice() {
  const { exit } = usePractice()
  const navigate = useNavigate()
  return () => {
    void navigate(exit())
  }
}
