import type { Page } from '@playwright/test'

import { DEMO_INSTANT } from '../../../scripts/seed'
import type { CaptureCase } from '../../capture-types'
import { asTraveler, atDemoInstant, lightAndDark } from '../page-setup'

// The harness has no hook after the load, so the page opens the menu itself.
async function openProfileMenu(page: Page) {
  await page.addInitScript(() => {
    const timer = setInterval(() => {
      const trigger = document.querySelector<HTMLButtonElement>(
        'button[aria-label$=", account menu"]',
      )
      if (trigger === null) return
      clearInterval(timer)
      trigger.click()
    }, 50)
  })
}

// The traveler on Today with the profile menu open, naming whose account is
// open on a shared device.
async function travelerMenuOpen(page: Page) {
  await page.clock.setFixedTime(new Date(DEMO_INSTANT))
  await asTraveler(page)
  await openProfileMenu(page)
}

// Today opens on the seeded trips, so the shell pins the date too.
export const CASES: CaptureCase[] = [
  ...lightAndDark('shell', '/', atDemoInstant),
  ...lightAndDark('shell-profile-menu', '/', travelerMenuOpen),
]
