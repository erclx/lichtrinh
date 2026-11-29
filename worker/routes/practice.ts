import type { Trip, TripWithEntries } from '@shared/trips.ts'
import { Hono } from 'hono'

import type { AuthEnv } from '../auth/guard.ts'
import { entriesOfTrip } from '../calendar/entries.ts'
import type { Db } from '../calendar/record.ts'
import { practiceTripOf, resetPractice } from '../calendar/trips.ts'
import { createDb } from '../db/client.ts'

// Every route here reads the signed-in account's own practice trip, never
// one a path or a body names, so no account can reach another's.
export const practiceRoutes = new Hono<AuthEnv>()
  .get('/practice', async (c) => {
    const db = createDb(c.env.DB)
    const trip = await practiceTripOf(db, c.var.user, new Date())
    return c.json(await withEntries(db, trip))
  })
  // A retry resets once more, which loses nothing, since the first reset
  // already left only the template behind.
  .post('/practice/reset', async (c) => {
    const db = createDb(c.env.DB)
    const trip = await resetPractice(db, c.var.user, new Date())
    return c.json(await withEntries(db, trip))
  })

async function withEntries(db: Db, trip: Trip): Promise<TripWithEntries> {
  return { trip, entries: await entriesOfTrip(db, trip.id) }
}
