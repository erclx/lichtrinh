import { expect, test } from '@playwright/test'

import { FIXTURE_ACCOUNTS } from '../scripts/seed'

const fixtureAdmin = FIXTURE_ACCOUNTS.find(({ role }) => role === 'admin')

test.use({ viewport: { width: 1440, height: 900 } })

test('a mouse drag across the day grid opens a prefilled form that saves', async ({
  page,
}) => {
  if (fixtureAdmin === undefined) throw new Error('The seed holds no admin')
  const tripId = crypto.randomUUID()
  // Only the date is pinned, so the grid draws no now line on the trip's day.
  await page.clock.setFixedTime(new Date('2031-10-01T03:00:00Z'))

  const signIn = await page.request.post('/api/auth/sign-in', {
    data: { username: fixtureAdmin.username, password: fixtureAdmin.password },
  })
  expect(signIn.ok()).toBe(true)
  const trip = await page.request.post('/api/trips', {
    data: {
      id: tripId,
      name: 'Lantern town',
      startsOn: '2031-10-20',
      endsOn: '2031-10-22',
      timeZone: 'Asia/Ho_Chi_Minh',
      currency: 'VND',
      homeCurrency: 'USD',
    },
  })
  expect(trip.ok()).toBe(true)
  await page.goto('/calendar?view=day&date=2031-10-21')

  const two = page.getByRole('link', { name: 'Add an entry at 14:00' })
  const three = page.getByRole('link', { name: 'Add an entry at 15:00' })
  await three.scrollIntoViewIfNeeded()
  const from = await two.boundingBox()
  const to = await three.boundingBox()
  if (from === null || to === null)
    throw new Error('The free hours drew no box')

  // From the top of 14:00 to a quarter past 15:00, which ends the span at 15:30.
  const x = from.x + from.width / 2
  await page.mouse.move(x, from.y + 4)
  await page.mouse.down()
  await page.mouse.move(x, to.y + to.height / 4 + 4, { steps: 8 })
  await page.mouse.up()

  await expect(page).toHaveURL(/start=14%3A00&minutes=90/)
  await expect(page.getByRole('button', { name: 'Starts 14:00' })).toBeVisible()
  await page.getByLabel('What is it?').fill('Lantern walk')
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  await expect(page.getByRole('status')).toContainText('Added “Lantern walk”')
  const saved = await page.request.get(`/api/trips/${tripId}`)
  expect((await saved.json()).entries).toEqual([
    expect.objectContaining({
      title: 'Lantern walk',
      startsOn: '2031-10-21',
      startTime: '14:00',
      endTime: '15:30',
    }),
  ])
})
