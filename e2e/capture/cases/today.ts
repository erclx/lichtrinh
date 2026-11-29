import type { CaptureCase } from '../../capture-types'
import { atDemoInstant, lightAndDark } from '../page-setup'

// The demo trip runs 13 to 20 May 2031 and the clock sits on the 15th, so the
// 17th shows the Today pill and the 22nd a day outside every trip.
export const CASES: CaptureCase[] = [
  ...lightAndDark('today-picked', '/?date=2031-05-17', atDemoInstant),
  ...lightAndDark('today-outside', '/?date=2031-05-22', atDemoInstant),
]
