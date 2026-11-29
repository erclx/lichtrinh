import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { createDb } from '../db/client.ts'
import { changes, chatMessages, chats, entries, trips } from '../db/schema.ts'
import { addTrip } from '../test/trips.ts'
import { addUser, signedIn } from '../test/users.ts'
import { createEntry, entriesOfTrip } from './entries.ts'
import { isRefused } from './record.ts'
import { listTrips, practiceTripOf, resetPractice } from './trips.ts'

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

/** A practice trip carrying a plan, its change, and a chat with a message. */
async function usedPractice() {
  const owner = await addUser()
  const trip = await practiceTripOf(db(), owner, AT)
  const added = await createEntry(
    db(),
    { userId: owner.id, source: 'person' },
    {
      id: crypto.randomUUID(),
      tripId: trip.id,
      title: 'Invented Harbor Walk',
      notes: null,
      kind: null,
      costMinor: null,
      startsOn: trip.startsOn,
      startTime: '15:00',
      endsOn: trip.startsOn,
      endTime: '16:00',
    },
    AT,
  )
  if (isRefused(added)) throw new Error(`Entry refused ${added.refused}`)
  const chatId = crypto.randomUUID()
  await db().insert(chats).values({
    id: chatId,
    ownerId: owner.id,
    tripId: trip.id,
    title: null,
    createdAt: AT,
    updatedAt: AT,
  })
  await db().insert(chatMessages).values({
    id: crypto.randomUUID(),
    chatId,
    role: 'user',
    text: 'Invented ask',
    status: 'complete',
    createdAt: AT,
  })
  return { owner, trip, added, chatId }
}

describe('resetPractice', () => {
  it('replaces the trip with a fresh one dated from `at`', async () => {
    const { owner, trip } = await usedPractice()

    const fresh = await resetPractice(
      db(),
      owner,
      new Date('2031-06-01T03:00:00Z'),
    )

    expect(fresh.id).not.toBe(trip.id)
    expect([fresh.startsOn, fresh.endsOn]).toEqual(['2031-05-31', '2031-06-05'])
    expect(await entriesOfTrip(db(), fresh.id)).toHaveLength(2)
    expect((await practiceTripOf(db(), owner, AT)).id).toBe(fresh.id)
  })

  it('removes the old trip with its entries, history, and chats', async () => {
    const { owner, trip, added, chatId } = await usedPractice()

    await resetPractice(db(), owner, AT)

    const [tripRows, entryRows, changeRows, chatRows, messageRows] =
      await Promise.all([
        db().select().from(trips).where(eq(trips.id, trip.id)),
        db().select().from(entries).where(eq(entries.tripId, trip.id)),
        db().select().from(changes).where(eq(changes.id, added.changeId)),
        db().select().from(chats).where(eq(chats.id, chatId)),
        db().select().from(chatMessages).where(eq(chatMessages.chatId, chatId)),
      ])
    expect(tripRows).toEqual([])
    expect(entryRows).toEqual([])
    expect(changeRows).toEqual([])
    expect(chatRows).toEqual([])
    expect(messageRows).toEqual([])
  })

  it('leaves another account practice trip and the shared trips', async () => {
    const { owner } = await usedPractice()
    const other = await usedPractice()
    const { cookie } = await signedIn()
    const { trip: shared } = await addTrip(cookie)

    await resetPractice(db(), owner, AT)

    expect(await entriesOfTrip(db(), other.trip.id)).toHaveLength(3)
    expect((await listTrips(db())).map(({ id }) => id)).toContain(shared.id)
  })

  it('seeds a trip for an account that never opened one', async () => {
    const owner = await addUser()

    const fresh = await resetPractice(db(), owner, AT)

    expect((await practiceTripOf(db(), owner, AT)).id).toBe(fresh.id)
  })
})
