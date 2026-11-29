import type { Page } from '@playwright/test'

import { FIXTURE_ACCOUNTS } from '../../../scripts/seed'
import type { CaptureCase } from '../../capture-types'
import { atDemoInstant, lightAndDark } from '../page-setup'

const admin = FIXTURE_ACCOUNTS.find(({ role }) => role === 'admin')

const stamp = {
  displayName: 'Admin',
  source: 'person',
  at: '2031-05-15T01:00:00.000Z',
} as const

// The server dates the practice trip around its own today, while the page
// clock sits on the demo instant, so the read is answered with an invented
// practice trip under way on the demo day.
const practiceTrip = {
  trip: {
    id: 'capture-practice',
    name: 'Practice trip',
    startsOn: '2031-05-14',
    endsOn: '2031-05-19',
    timeZone: 'Asia/Ho_Chi_Minh',
    currency: 'VND',
    homeCurrency: 'VND',
    color: 'olive',
    version: 1,
  },
  entries: [
    {
      id: 'capture-practice-walk',
      tripId: 'capture-practice',
      title: 'Old quarter walk',
      notes: null,
      kind: 'sights',
      startsOn: '2031-05-15',
      startTime: '09:00',
      endsOn: '2031-05-15',
      endTime: '11:00',
      timeZone: 'Asia/Ho_Chi_Minh',
      costMinor: null,
      done: null,
      version: 1,
      addedBy: stamp,
      changedBy: stamp,
    },
    {
      id: 'capture-practice-lunch',
      tripId: 'capture-practice',
      title: 'Lunch',
      notes: null,
      kind: 'food',
      startsOn: '2031-05-15',
      startTime: '12:00',
      endsOn: '2031-05-15',
      endTime: '13:00',
      timeZone: 'Asia/Ho_Chi_Minh',
      costMinor: 100000,
      done: null,
      version: 1,
      addedBy: stamp,
      changedBy: stamp,
    },
  ],
}

function tutorialAt(page: Page, step: number | null) {
  return page.route('**/api/practice/tutorial', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: { step } })
      : route.fallback(),
  )
}

// Opens the page already in practice with the coach on its first step.
async function inPractice(page: Page) {
  if (admin === undefined) throw new Error('The seed holds no admin')
  await atDemoInstant(page)
  await page.addInitScript(
    (userId) =>
      sessionStorage.setItem(
        'lichtrinh.practice',
        JSON.stringify({ userId, returnTo: '/settings', coaching: true }),
      ),
    admin.id,
  )
  await page.route('**/api/practice', (route) =>
    route.fulfill({ json: practiceTrip }),
  )
  await page.route(`**/api/trips/${practiceTrip.trip.id}`, (route) =>
    route.fulfill({ json: practiceTrip }),
  )
  await tutorialAt(page, 0)
}

// An account with trips that never opened the tutorial sees the offer.
async function neverCoached(page: Page) {
  await atDemoInstant(page)
  await tutorialAt(page, null)
}

export const CASES: CaptureCase[] = [
  ...lightAndDark('practice-coach', '/', inPractice),
  ...lightAndDark('today-tutorial-card', '/', neverCoached),
]
