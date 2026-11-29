import type { Page } from '@playwright/test'

import type { CaptureCase } from '../../capture-types'
import { atDemoInstant, lightAndDark, TRIP_PATH } from '../page-setup'

// The layout chosen on this device before the load, against each width's default.
function withLayout(layout: 'grid' | 'list') {
  return async (page: Page) => {
    await page.addInitScript(
      (choice) => localStorage.setItem('lichtrinh.trips-layout', choice),
      layout,
    )
    await atDemoInstant(page)
  }
}

// New trip refused with nothing filled, so focus lands on the invalid name and
// the frame shows its focus ring in the error color with no ink ring over it.
async function refusedWithFocus(page: Page) {
  await page.addInitScript(() => {
    const timer = setInterval(() => {
      const create = [...document.querySelectorAll('button')].find(
        (button) => button.textContent === 'Create trip',
      )
      if (create === undefined) return
      clearInterval(timer)
      create.click()
    }, 50)
  })
  await atDemoInstant(page)
}

export const CASES: CaptureCase[] = [
  ...lightAndDark('trips', '/trips', atDemoInstant),
  ...lightAndDark('trips-grid', '/trips', withLayout('grid')),
  ...lightAndDark('trips-list', '/trips', withLayout('list')),
  ...lightAndDark('trip-overview', TRIP_PATH, atDemoInstant),
  ...lightAndDark('trip-new', '/trips/new', atDemoInstant),
  ...lightAndDark('trip-new-refused', '/trips/new', refusedWithFocus),
  ...lightAndDark('trip-edit', `${TRIP_PATH}/edit`, atDemoInstant),
]
