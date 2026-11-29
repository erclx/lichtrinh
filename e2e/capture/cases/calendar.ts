import { DEMO_DAY } from '../../../scripts/seed'
import type { CaptureCase } from '../../capture-types'
import { atDemoInstantInTripZone, lightAndDark } from '../page-setup'

type View = 'day' | 'week' | 'month' | 'year'

/** One view of the Calendar tab over the seeded trips. */
function viewCases(view: View, hide: string[] = []): CaptureCase[] {
  const search = new URLSearchParams({ view, date: DEMO_DAY.date })
  for (const id of hide) search.append('hide', id)
  return lightAndDark(
    `calendar-${view}`,
    `/calendar?${search}`,
    atDemoInstantInTripZone,
  )
}

export const CASES: CaptureCase[] = [
  ...viewCases('month'),
  ...viewCases('week'),
  ...viewCases('day'),
  // One trip hidden, so the legend shows a tick off and its bar gone.
  ...viewCases('year', ['fixture-trip-island']),
]
