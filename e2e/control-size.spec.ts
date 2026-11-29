import { expect, type Page, test } from '@playwright/test'

import { FIXTURE_ACCOUNTS } from '../scripts/seed'
import { inLanguage } from './capture/page-setup'

const traveler = FIXTURE_ACCOUNTS.find(({ canChat }) => canChat)

async function signInAsTraveler(page: Page) {
  if (traveler === undefined) throw new Error('The seed holds no traveler')
  await inLanguage(page, 'en')
  const signIn = await page.request.post('/api/auth/sign-in', {
    data: { username: traveler.username, password: traveler.password },
  })
  expect(signIn.ok()).toBe(true)
}

/** The rendered height of Trips' New trip control, which reads the target. */
async function newTripHeight(page: Page) {
  await page.goto('/trips')
  const box = await page.getByRole('link', { name: 'New trip' }).boundingBox()
  if (box === null) throw new Error('New trip has no box to measure')
  return Math.round(box.height)
}

test.describe('a mouse at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('draws controls 36px tall', async ({ page }) => {
    await signInAsTraveler(page)

    expect(await newTripHeight(page)).toBe(36)
  })
})

// The pointer decides the size and the width never does, so a landscape
// iPad as wide as a laptop keeps the touch size.
for (const viewport of [
  { width: 390, height: 844 },
  { width: 834, height: 1194 },
  { width: 1194, height: 834 },
]) {
  test.describe(`a finger at ${viewport.width}`, () => {
    test.use({ viewport, hasTouch: true })

    test('draws controls 48px tall', async ({ page }) => {
      await signInAsTraveler(page)

      expect(await newTripHeight(page)).toBe(48)
    })
  })
}
