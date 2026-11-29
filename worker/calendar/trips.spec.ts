import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

import { createDb } from '../db/client.ts'
import { addTrip } from '../test/trips.ts'
import { addUser, signedIn } from '../test/users.ts'
import { entriesOfTrip } from './entries.ts'
import { listTrips, practiceTripOf } from './trips.ts'

const AT = new Date('2031-04-12T03:00:00Z')

function db() {
  return createDb(env.DB)
}

describe('listTrips', () => {
  it('leaves out every practice trip and keeps the shared ones', async () => {
    const { cookie } = await signedIn()
    const owner = await addUser()
    const { trip: shared } = await addTrip(cookie)
    const practice = await practiceTripOf(db(), owner, AT)

    const ids = (await listTrips(db())).map(({ id }) => id)

    expect(ids).toContain(shared.id)
    expect(ids).not.toContain(practice.id)
  })
})

describe('practiceTripOf', () => {
  it('dates the trip from the day before `at` to four days after', async () => {
    const owner = await addUser()

    const trip = await practiceTripOf(db(), owner, AT)

    expect([trip.startsOn, trip.endsOn]).toEqual(['2031-04-11', '2031-04-16'])
  })

  it('seeds the two plans on the day of `at`', async () => {
    const owner = await addUser()

    const trip = await practiceTripOf(db(), owner, AT)

    const entries = await entriesOfTrip(db(), trip.id)
    expect(entries.map((e) => [e.startsOn, e.startTime])).toEqual([
      ['2031-04-12', '09:00'],
      ['2031-04-12', '12:00'],
    ])
  })

  it('stamps the seeded plans as the owner own', async () => {
    const owner = await addUser()

    const trip = await practiceTripOf(db(), owner, AT)

    const [entry] = await entriesOfTrip(db(), trip.id)
    expect(entry.addedBy).toMatchObject({
      displayName: owner.displayName,
      source: 'person',
    })
  })

  it('answers the stored trip on a later day, unmoved', async () => {
    const owner = await addUser()
    const first = await practiceTripOf(db(), owner, AT)

    const later = await practiceTripOf(
      db(),
      owner,
      new Date('2031-05-20T03:00:00Z'),
    )

    expect(later).toEqual(first)
  })

  it('falls back to Vietnamese for an account with no language', async () => {
    const unset = await addUser({ language: null })
    const vietnamese = await addUser({ language: 'vi' })

    const trip = await practiceTripOf(db(), unset, AT)

    expect(trip.name).toBe((await practiceTripOf(db(), vietnamese, AT)).name)
  })
})
