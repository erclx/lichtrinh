import { backup } from '@shared/backup.ts'
import { entryList } from '@shared/entries.ts'
import { nowInZone } from '@shared/trip-time.ts'
import { tripList, tripWithEntries } from '@shared/trips.ts'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

import { app } from '../app.ts'
import { bare } from '../test/requests.ts'
import { addEntry, addTrip } from '../test/trips.ts'
import { signedIn } from '../test/users.ts'

const PRACTICE_ZONE = 'Asia/Ho_Chi_Minh'

function get(path: string, cookie: string) {
  return app.request(`/api/${path}`, bare('GET', cookie), env)
}

async function readPractice(cookie: string) {
  const res = await get('practice', cookie)
  if (res.status !== 200) throw new Error(`Practice answered ${res.status}`)
  return tripWithEntries.parse(await res.json())
}

async function listedTripIds(cookie: string) {
  const { trips } = tripList.parse(await (await get('trips', cookie)).json())
  return trips.map(({ id }) => id)
}

describe('GET /api/practice', () => {
  it('answers 401 when signed out', async () => {
    const res = await app.request('/api/practice', bare('GET'), env)

    expect(res.status).toBe(401)
  })

  it('seeds a trip under way today holding two plans today', async () => {
    const { cookie } = await signedIn()
    const today = nowInZone(new Date(), PRACTICE_ZONE).date

    const { trip, entries } = await readPractice(cookie)

    expect(trip.startsOn < today && today < trip.endsOn).toBe(true)
    expect(entries.map((entry) => entry.startsOn)).toEqual([today, today])
  })

  it('answers the same trip on every read', async () => {
    const { cookie } = await signedIn()

    const first = await readPractice(cookie)
    const second = await readPractice(cookie)

    expect(second.trip.id).toBe(first.trip.id)
    expect(second.entries).toHaveLength(2)
  })

  it('seeds one trip when two first reads race', async () => {
    const { cookie } = await signedIn()

    const [one, two] = await Promise.all([
      readPractice(cookie),
      readPractice(cookie),
    ])

    expect(two.trip.id).toBe(one.trip.id)
    expect((await readPractice(cookie)).entries).toHaveLength(2)
  })

  it('gives each account a trip of its own', async () => {
    const traveler = await signedIn()
    const family = await signedIn()

    const mine = await readPractice(traveler.cookie)
    const theirs = await readPractice(family.cookie)

    expect(theirs.trip.id).not.toBe(mine.trip.id)
  })

  it('writes the plans in the account language', async () => {
    const vietnamese = await signedIn({ language: 'vi' })
    const english = await signedIn({ language: 'en' })

    const vi = await readPractice(vietnamese.cookie)
    const en = await readPractice(english.cookie)

    expect(en.trip.name).not.toBe(vi.trip.name)
  })
})

describe('the shared reads', () => {
  it('list no practice trip, the caller own included', async () => {
    const traveler = await signedIn()
    const family = await signedIn()
    const { trip: shared } = await addTrip(family.cookie)
    const { trip: practice } = await readPractice(traveler.cookie)

    const ids = await listedTripIds(traveler.cookie)

    expect(ids).toContain(shared.id)
    expect(ids).not.toContain(practice.id)
  })

  it('range no practice entry over its dates', async () => {
    const traveler = await signedIn()
    const { trip, entries } = await readPractice(traveler.cookie)

    const res = await get(
      `entries?from=${trip.startsOn}&to=${trip.endsOn}`,
      traveler.cookie,
    )

    const listed = entryList.parse(await res.json()).entries.map((e) => e.id)
    expect(listed).not.toContain(entries[0].id)
    expect(listed).not.toContain(entries[1].id)
  })

  it('leave every practice trip out of the backup', async () => {
    const admin = await signedIn({ role: 'admin' })
    const traveler = await signedIn()
    const { trip: shared } = await addTrip(admin.cookie)
    await addEntry(admin.cookie, shared.id)
    const mine = await readPractice(traveler.cookie)
    const own = await readPractice(admin.cookie)

    const res = await get('admin/backup', admin.cookie)

    const { trips } = backup.parse(await res.json())
    const ids = trips.map(({ trip }) => trip.id)
    expect(ids).toContain(shared.id)
    expect(ids).not.toContain(mine.trip.id)
    expect(ids).not.toContain(own.trip.id)
  })
})
