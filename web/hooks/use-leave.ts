import { useNavigate } from 'react-router'

/**
 * How many in-app entries sit behind the current one, from the `idx` the
 * router raises on a push and keeps on a replace, so a replaced cold entry
 * still reads zero. A memory router writes none, so it reads zero too.
 */
export function historyDepth(): number {
  const state: unknown = window.history.state
  if (typeof state !== 'object' || state === null || !('idx' in state)) {
    return 0
  }
  return typeof state.idx === 'number' ? state.idx : 0
}

/**
 * Leaves a page for the one that opened it, stepping back through history
 * when the app holds `steps` entries behind it, and replacing the page with
 * `fallback` otherwise, so a save never leaves its opener in history twice.
 */
export function useLeave() {
  const navigate = useNavigate()
  return (fallback: string, steps = 1) => {
    if (historyDepth() >= steps) {
      void navigate(-steps)
    } else {
      void navigate(fallback, { replace: true })
    }
  }
}
