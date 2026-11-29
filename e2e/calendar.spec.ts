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

test('a tap on the bottom of a short entry opens it rather than adding', async ({
  page,
}) => {
  if (fixtureAdmin === undefined) throw new Error('The seed holds no admin')
  const tripId = crypto.randomUUID()
  const entryId = crypto.randomUUID()
  await page.clock.setFixedTime(new Date('2031-11-01T03:00:00Z'))

  const signIn = await page.request.post('/api/auth/sign-in', {
    data: { username: fixtureAdmin.username, password: fixtureAdmin.password },
  })
  expect(signIn.ok()).toBe(true)
  const trip = await page.request.post('/api/trips', {
    data: {
      id: tripId,
      name: 'Hill station',
      startsOn: '2031-11-10',
      endsOn: '2031-11-12',
      timeZone: 'Asia/Ho_Chi_Minh',
      currency: 'VND',
      homeCurrency: 'USD',
    },
  })
  expect(trip.ok()).toBe(true)
  // 15 minutes draws at the 48px floor, past 11:00, which stays a free hour.
  const entry = await page.request.post('/api/entries', {
    data: {
      id: entryId,
      tripId,
      title: 'Tea stop',
      startsOn: '2031-11-11',
      startTime: '10:45',
      endsOn: '2031-11-11',
      endTime: '11:00',
    },
  })
  expect(entry.ok()).toBe(true)
  await page.goto('/calendar?view=day&date=2031-11-11')

  const block = page.getByRole('link', { name: /^Tea stop/ })
  await expect(
    page.getByRole('link', { name: 'Add an entry at 11:00' }),
  ).toBeAttached()
  const box = await block.boundingBox()
  if (box === null) throw new Error('The entry drew no box')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 4)

  await expect(page).toHaveURL(`/entries/${entryId}`)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('a tab over a block scrolled under it takes the tap', async ({
    page,
  }) => {
    if (fixtureAdmin === undefined) throw new Error('The seed holds no admin')
    const tripId = crypto.randomUUID()
    await page.clock.setFixedTime(new Date('2031-12-01T03:00:00Z'))

    const signIn = await page.request.post('/api/auth/sign-in', {
      data: {
        username: fixtureAdmin.username,
        password: fixtureAdmin.password,
      },
    })
    expect(signIn.ok()).toBe(true)
    const trip = await page.request.post('/api/trips', {
      data: {
        id: tripId,
        name: 'Rice terraces',
        startsOn: '2031-12-10',
        endsOn: '2031-12-12',
        timeZone: 'Asia/Ho_Chi_Minh',
        currency: 'VND',
        homeCurrency: 'USD',
      },
    })
    expect(trip.ok()).toBe(true)
    // Long enough that the block fills the screen behind the tabs wherever the page opens.
    const entry = await page.request.post('/api/entries', {
      data: {
        id: crypto.randomUUID(),
        tripId,
        title: 'Terrace walk',
        startsOn: '2031-12-11',
        startTime: '06:00',
        endsOn: '2031-12-11',
        endTime: '22:00',
      },
    })
    expect(entry.ok()).toBe(true)
    await page.goto('/calendar?view=day&date=2031-12-11')

    const trips = page.getByRole('link', { name: 'Trips', exact: true })
    const tab = await trips.boundingBox()
    const block = await page
      .getByRole('link', { name: /^Terrace walk/ })
      .boundingBox()
    if (tab === null || block === null)
      throw new Error('The tab or the block drew no box')
    const x = tab.x + tab.width / 2
    const y = tab.y + tab.height / 2
    expect(x).toBeGreaterThan(block.x)
    expect(x).toBeLessThan(block.x + block.width)
    expect(y).toBeGreaterThan(block.y)
    expect(y).toBeLessThan(block.y + block.height)
    await page.mouse.click(x, y)

    await expect(page).toHaveURL('/trips')
  })
})
