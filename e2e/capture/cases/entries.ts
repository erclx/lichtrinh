import type { Page } from '@playwright/test'

import { DEMO_DAY } from '../../../scripts/seed'
import type { CaptureCase } from '../../capture-types'
import {
  atDemoInstant,
  atDemoInstantInTripZone,
  lightAndDark,
} from '../page-setup'

const exactEntry = 'fixture-entry-market'

// Rewrites the market's answer in the page alone to a start off the half hour
// and a length no chip offers, so the edit opens on the wheels and steppers.
async function atExactTimes(page: Page) {
  await page.route(`**/api/entries/${exactEntry}`, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback()
    const response = await route.fetch()
    if (!response.ok()) return route.fulfill({ response })
    const body = (await response.json()) as { entry: Record<string, unknown> }
    await route.fulfill({
      response,
      json: {
        ...body,
        entry: { ...body.entry, startTime: '08:15', endTime: '12:30' },
      },
    })
  })
  await atDemoInstant(page)
}

export const CASES: CaptureCase[] = [
  ...lightAndDark(
    'entry-add',
    `/entries/new?trip=${DEMO_DAY.tripId}&date=${DEMO_DAY.date}`,
    atDemoInstant,
  ),
  ...lightAndDark(
    'entry-edit-exact',
    `/entries/${exactEntry}/edit`,
    atExactTimes,
  ),
  ...lightAndDark('entry-edit', `/entries/${exactEntry}/edit`, atDemoInstant),
  ...lightAndDark(
    'entry-detail',
    `/entries/${exactEntry}`,
    atDemoInstantInTripZone,
  ),
]
