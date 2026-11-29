import type { TripWithEntries } from '@shared/trips.ts'
import { Hono } from 'hono'

import type { AuthEnv } from '../auth/guard.ts'
import { entriesOfTrip } from '../calendar/entries.ts'
import { practiceTripOf } from '../calendar/trips.ts'
import { createDb } from '../db/client.ts'

// Every route here reads the signed-in account's own practice trip, never
// one a path or a body names, so no account can reach another's.
export const practiceRoutes = new Hono<AuthEnv>().get(
  '/practice',
  async (c) => {
    const db = createDb(c.env.DB)
    const trip = await practiceTripOf(db, c.var.user, new Date())
    const body: TripWithEntries = {
      trip,
      entries: await entriesOfTrip(db, trip.id),
    }
    return c.json(body)
  },
)
