import { expect, test } from '@playwright/test'

import { FIXTURE_ACCOUNTS } from '../scripts/seed'

const admin = FIXTURE_ACCOUNTS.find(({ role }) => role === 'admin')
const traveler = FIXTURE_ACCOUNTS.find(({ role }) => role === 'member')

test('a person walks the tutorial on the practice trip, which no other account sees', async ({
  page,
  browser,
}) => {
  if (admin === undefined || traveler === undefined) {
    throw new Error('The seed holds no admin or no member')
  }
  const signIn = await page.request.post('/api/auth/sign-in', {
    data: { username: admin.username, password: admin.password },
  })
  expect(signIn.ok()).toBe(true)

  await page.goto('/settings')
  await page.getByRole('button', { name: 'Replay the tutorial' }).click()
  await expect(
    page.getByText('Practice mode · changes here never touch the real plan'),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Step 1/4 · Add by hand' }),
  ).toBeVisible()

  await page.getByRole('link', { name: /Add an activity on/ }).click()
  await page.getByLabel('What is it?').fill('Coffee by the lake')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(
    page.getByRole('heading', { name: 'Step 2/4 · Undo' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Step 3/4 · The assistant is off' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()

  await expect(
    page.getByRole('heading', { name: 'Step 4/4 · The clock checks it off' }),
  ).toBeVisible()
  await page.getByRole('button', { name: /“Lunch”/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Tutorial done' }),
  ).toBeVisible()

  const practice = await page.request.get('/api/practice')
  const { trip } = (await practice.json()) as { trip: { id: string } }

  await page.getByRole('button', { name: 'Exit practice mode' }).click()
  await expect(page).toHaveURL(/\/settings$/)
  await expect(page.getByText(/Practice mode/)).toHaveCount(0)

  const backup = await page.request.get('/api/admin/backup')
  expect(JSON.stringify(await backup.json())).not.toContain(trip.id)

  const other = await browser.newContext()
  const family = await other.newPage()
  const familySignIn = await family.request.post('/api/auth/sign-in', {
    data: { username: traveler.username, password: traveler.password },
  })
  expect(familySignIn.ok()).toBe(true)
  const trips = await family.request.get('/api/trips')
  expect(JSON.stringify(await trips.json())).not.toContain(trip.id)
  const history = await family.request.get(`/api/trips/${trip.id}/changes`)
  expect(history.status()).toBe(404)
  await family.goto('/trips')
  await expect(family.getByRole('main')).not.toContainText('Practice trip')
  await other.close()
})
