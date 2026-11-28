import { expect, type Locator, type Page, test } from '@playwright/test'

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

/** Presses the grip's middle and drags it sideways by `dx`, in steps. */
async function dragBy(page: Page, grip: Locator, dx: number) {
  const box = await grip.boundingBox()
  if (box === null) throw new Error('The grip has no box to press')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y, { steps: 8 })
  await page.mouse.up()
}

async function widthOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('The panel has no box to measure')
  return Math.round(box.width)
}

test.describe('the panel grips at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('dragging the sidebar grip widens it, selects nothing, and holds after a reload', async ({
    page,
  }) => {
    await signInAsTraveler(page)
    await page.goto('/')
    const sidebar = page.getByRole('navigation', { name: 'Main' }).first()
    const grip = page.getByRole('separator', { name: 'Resize sidebar' })
    await expect(grip).toHaveAttribute('aria-valuenow', '200')

    await dragBy(page, grip, 40)

    await expect(grip).toHaveAttribute('aria-valuenow', '240')
    expect(await widthOf(sidebar)).toBe(240)
    expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toBe('')
    await page.reload()
    await expect(grip).toHaveAttribute('aria-valuenow', '240')
    expect(await widthOf(sidebar)).toBe(240)
  })

  test('dragging the chat grip left widens the dock and holds after a reload', async ({
    page,
  }) => {
    await signInAsTraveler(page)
    await page.goto('/')
    const dock = page.getByRole('complementary')
    const grip = page.getByRole('separator', { name: 'Resize chat' })
    await expect(grip).toHaveAttribute('aria-valuenow', '320')

    await dragBy(page, grip, -60)

    await expect(grip).toHaveAttribute('aria-valuenow', '380')
    expect(await widthOf(dock)).toBe(380)
    await page.reload()
    await expect(grip).toHaveAttribute('aria-valuenow', '380')
    expect(await widthOf(dock)).toBe(380)
  })
})

test.describe('the panel grips on smaller screens', () => {
  for (const width of [834, 390]) {
    test(`shows no grip at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await signInAsTraveler(page)
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()

      await expect(
        page.getByRole('separator', { name: 'Resize sidebar' }),
      ).toHaveCount(0)
      await expect(
        page.getByRole('separator', { name: 'Resize chat' }),
      ).toHaveCount(0)
    })
  }
})
