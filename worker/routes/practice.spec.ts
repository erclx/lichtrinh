import { backup } from '@shared/backup.ts'
import { changePage } from '@shared/changes.ts'
import { chatList, chatRead } from '@shared/chats.ts'
import { entryList, entryWrite } from '@shared/entries.ts'
import { apiError } from '@shared/errors.ts'
import { TUTORIAL_STEPS, tutorialState } from '@shared/practice.ts'
import { nowInZone } from '@shared/trip-time.ts'
import { tripList, tripWithEntries } from '@shared/trips.ts'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

import { app } from '../app.ts'
import { bare, json } from '../test/requests.ts'
import { addEntry, addTrip, entryBody, postEntry } from '../test/trips.ts'
import { signedIn } from '../test/users.ts'

const PRACTICE_ZONE = 'Asia/Ho_Chi_Minh'

function get(path: string, cookie: string) {
  return app.request(`/api/${path}`, bare('GET', cookie), env)
}

function send(cookie: string, method: string, path: string, body: unknown) {
  return app.request(`/api/${path}`, json(method, body, cookie), env)
}

async function errorCode(res: Response) {
  return apiError.parse(await res.json()).error.code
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

/** A practice trip, its first seeded plan, and a plan its owner added. */
async function practiceWithChange() {
  const owner = await signedIn()
  const { trip, entries } = await readPractice(owner.cookie)
  const res = await postEntry(
    owner.cookie,
    entryBody(trip.id, { startsOn: trip.startsOn, endsOn: trip.startsOn }),
  )
  const added = entryWrite.parse(await res.json())
  return { owner, trip, seeded: entries[0], added }
}

describe('another account', () => {
  it('reads no practice trip by id', async () => {
    const { trip } = await practiceWithChange()
    const family = await signedIn()

    const res = await get(`trips/${trip.id}`, family.cookie)

    expect(res.status).toBe(404)
  })

  it('reads no practice entry by id', async () => {
    const { seeded } = await practiceWithChange()
    const family = await signedIn()

    const res = await get(`entries/${seeded.id}`, family.cookie)

    expect(res.status).toBe(404)
  })

  it('reads no practice history', async () => {
    const { trip } = await practiceWithChange()
    const family = await signedIn()

    const res = await get(`trips/${trip.id}/changes`, family.cookie)

    expect(res.status).toBe(404)
  })

  it('changes no practice trip', async () => {
    const { trip } = await practiceWithChange()
    const family = await signedIn()

    const res = await send(family.cookie, 'PATCH', `trips/${trip.id}`, {
      version: trip.version,
      name: 'Invented Rename',
    })

    expect(res.status).toBe(404)
  })

  it('deletes no practice trip', async () => {
    const { trip } = await practiceWithChange()
    const family = await signedIn()

    const res = await send(family.cookie, 'DELETE', `trips/${trip.id}`, {
      version: trip.version,
    })

    expect(res.status).toBe(404)
  })

  it('adds no entry to a practice trip', async () => {
    const { trip } = await practiceWithChange()
    const family = await signedIn()

    const res = await postEntry(
      family.cookie,
      entryBody(trip.id, { startsOn: trip.startsOn, endsOn: trip.startsOn }),
    )

    expect(res.status).toBe(404)
  })

  it('changes no practice entry', async () => {
    const { seeded } = await practiceWithChange()
    const family = await signedIn()

    const res = await send(family.cookie, 'PATCH', `entries/${seeded.id}`, {
      version: seeded.version,
      title: 'Invented Rename',
    })

    expect(res.status).toBe(404)
  })

  it('removes no practice entry', async () => {
    const { seeded } = await practiceWithChange()
    const family = await signedIn()

    const res = await send(family.cookie, 'DELETE', `entries/${seeded.id}`, {
      version: seeded.version,
    })

    expect(res.status).toBe(404)
  })

  it('undoes no practice change', async () => {
    const { added } = await practiceWithChange()
    const family = await signedIn()

    const res = await send(
      family.cookie,
      'POST',
      `changes/${added.changeId}/undo`,
      { undoId: crypto.randomUUID() },
    )

    expect(res.status).toBe(404)
  })
})

describe('the practice owner', () => {
  it('reads the practice history of its own writes', async () => {
    const { owner, trip, added } = await practiceWithChange()

    const res = await get(`trips/${trip.id}/changes`, owner.cookie)

    const ids = changePage.parse(await res.json()).changes.map((c) => c.id)
    expect(ids).toEqual([added.changeId])
  })

  it('undoes its own practice change', async () => {
    const { owner, added } = await practiceWithChange()

    const res = await send(
      owner.cookie,
      'POST',
      `changes/${added.changeId}/undo`,
      { undoId: crypto.randomUUID() },
    )

    expect(res.status).toBe(201)
    expect((await readPractice(owner.cookie)).entries).toHaveLength(2)
  })

  it('checks off a seeded practice entry', async () => {
    const { owner, seeded } = await practiceWithChange()

    const res = await send(owner.cookie, 'PATCH', `entries/${seeded.id}`, {
      version: seeded.version,
      done: true,
    })

    expect(res.status).toBe(200)
  })

  it('is refused undoing a cost clear once the currency changed', async () => {
    const owner = await signedIn()
    const { trip, entries } = await readPractice(owner.cookie)
    const lunch = entries.find((entry) => entry.costMinor !== null)
    if (lunch === undefined) throw new Error('The seed carries no cost')
    const cleared = await send(owner.cookie, 'PATCH', `entries/${lunch.id}`, {
      version: lunch.version,
      costMinor: null,
    })
    const { changeId } = entryWrite.parse(await cleared.json())
    await send(owner.cookie, 'PATCH', `trips/${trip.id}`, {
      version: trip.version,
      currency: 'USD',
    })

    const res = await send(owner.cookie, 'POST', `changes/${changeId}/undo`, {
      undoId: crypto.randomUUID(),
    })

    expect(res.status).toBe(409)
    expect(await errorCode(res)).toBe('currency_has_costs')
  })

  it('is refused deleting its practice trip, which reset replaces', async () => {
    const { owner, trip } = await practiceWithChange()

    const res = await send(owner.cookie, 'DELETE', `trips/${trip.id}`, {
      version: trip.version,
    })

    expect(res.status).toBe(409)
    expect(await errorCode(res)).toBe('practice_trip')
  })
})

describe('POST /api/practice/reset', () => {
  it('answers the fresh trip and its two plans alone', async () => {
    const { owner, trip } = await practiceWithChange()

    const res = await send(owner.cookie, 'POST', 'practice/reset', {})

    expect(res.status).toBe(200)
    const fresh = tripWithEntries.parse(await res.json())
    expect(fresh.trip.id).not.toBe(trip.id)
    expect(fresh.entries).toHaveLength(2)
    expect((await readPractice(owner.cookie)).trip.id).toBe(fresh.trip.id)
  })

  it('leaves another account practice trip as it was', async () => {
    const traveler = await practiceWithChange()
    const family = await signedIn()

    await send(family.cookie, 'POST', 'practice/reset', {})

    const after = await readPractice(traveler.owner.cookie)
    expect(after.trip.id).toBe(traveler.trip.id)
    expect(after.entries).toHaveLength(3)
  })
})

async function readStep(cookie: string) {
  const res = await get('practice/tutorial', cookie)
  return tutorialState.parse(await res.json()).step
}

describe('the tutorial step', () => {
  it('reads null before the tutorial ever opened', async () => {
    const { cookie } = await signedIn()

    expect(await readStep(cookie)).toBeNull()
  })

  it('keeps the step written on the account', async () => {
    const { cookie } = await signedIn()

    const res = await send(cookie, 'PATCH', 'practice/tutorial', { step: 2 })

    expect(tutorialState.parse(await res.json())).toEqual({ step: 2 })
    expect(await readStep(cookie)).toBe(2)
  })

  it('starts over from 0 after finishing', async () => {
    const { cookie } = await signedIn()
    await send(cookie, 'PATCH', 'practice/tutorial', { step: TUTORIAL_STEPS })

    await send(cookie, 'PATCH', 'practice/tutorial', { step: 0 })

    expect(await readStep(cookie)).toBe(0)
  })

  it('refuses a step past the last', async () => {
    const { cookie } = await signedIn()

    const res = await send(cookie, 'PATCH', 'practice/tutorial', {
      step: TUTORIAL_STEPS + 1,
    })

    expect(res.status).toBe(400)
    expect(await readStep(cookie)).toBeNull()
  })

  it('refuses a body naming another account', async () => {
    const { cookie } = await signedIn()
    const family = await signedIn()

    const res = await send(cookie, 'PATCH', 'practice/tutorial', {
      step: 1,
      userId: family.user.id,
    })

    expect(res.status).toBe(400)
    expect(await readStep(family.cookie)).toBeNull()
  })

  it('writes one account alone', async () => {
    const traveler = await signedIn()
    const family = await signedIn()

    await send(traveler.cookie, 'PATCH', 'practice/tutorial', { step: 3 })

    expect(await readStep(family.cookie)).toBeNull()
  })
})

async function createChat(cookie: string, tripId?: string) {
  const res = await send(cookie, 'POST', 'chats', {
    id: crypto.randomUUID(),
    ...(tripId === undefined ? {} : { tripId }),
  })
  if (res.status !== 201) throw new Error(`Chat create answered ${res.status}`)
  return chatRead.parse(await res.json()).chat
}

describe('a chat', () => {
  it('binds to the caller own practice trip when it names it', async () => {
    const { cookie } = await signedIn({ canChat: true })
    const { trip } = await readPractice(cookie)

    const chat = await createChat(cookie, trip.id)

    expect(chat.tripId).toBe(trip.id)
  })

  it('never binds to another account practice trip', async () => {
    const traveler = await signedIn()
    const { trip } = await readPractice(traveler.cookie)
    const family = await signedIn({ canChat: true })
    await addTrip(family.cookie)

    const chat = await createChat(family.cookie, trip.id)

    expect(chat.tripId).not.toBe(trip.id)
  })

  it('never picks a practice trip when it names none', async () => {
    const { cookie } = await signedIn({ canChat: true })
    const { trip } = await readPractice(cookie)
    await addTrip(cookie)

    const chat = await createChat(cookie)

    expect(chat.tripId).not.toBe(trip.id)
  })

  it('on practice stays out of the chat list and opens by id', async () => {
    const { cookie } = await signedIn({ canChat: true })
    const { trip: shared } = await addTrip(cookie)
    const { trip } = await readPractice(cookie)
    const real = await createChat(cookie, shared.id)
    const practice = await createChat(cookie, trip.id)

    const listed = chatList.parse(await (await get('chats', cookie)).json())
    const opened = await get(`chats/${practice.id}`, cookie)

    expect(listed.chats.map((chat) => chat.id)).toEqual([real.id])
    expect(opened.status).toBe(200)
  })

  it('on practice lists alone under the practice scope', async () => {
    const { cookie } = await signedIn({ canChat: true })
    const { trip: shared } = await addTrip(cookie)
    const { trip } = await readPractice(cookie)
    await createChat(cookie, shared.id)
    const practice = await createChat(cookie, trip.id)

    const res = await get('chats?practice=true', cookie)

    const listed = chatList.parse(await res.json())
    expect(listed.chats.map((chat) => chat.id)).toEqual([practice.id])
  })

  it('of another account stays out of the practice scope', async () => {
    const traveler = await signedIn({ canChat: true })
    const { trip } = await readPractice(traveler.cookie)
    await createChat(traveler.cookie, trip.id)
    const family = await signedIn({ canChat: true })

    const res = await get('chats?practice=true', family.cookie)

    expect(chatList.parse(await res.json()).chats).toEqual([])
  })
})
