import type { TutorialState } from '@shared/practice.ts'
import { tutorialUpdate } from '@shared/practice.ts'
import type { Trip, TripWithEntries } from '@shared/trips.ts'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'

import type { AuthEnv } from '../auth/guard.ts'
import { entriesOfTrip } from '../calendar/entries.ts'
import type { Db } from '../calendar/record.ts'
import { practiceTripOf, resetPractice } from '../calendar/trips.ts'
import { createDb } from '../db/client.ts'
import { users } from '../db/schema.ts'
import { parseBody } from '../envelope.ts'
import { logOutcome } from '../log.ts'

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
  .get('/practice/tutorial', async (c) => {
    const row = await createDb(c.env.DB)
      .select({ step: users.tutorialStep })
      .from(users)
      .where(eq(users.id, c.var.user.id))
      .get()
    const body: TutorialState = { step: row?.step ?? null }
    return c.json(body)
  })
  // Strict, so a body naming another account fails, and the write reaches
  // the session's own row alone.
  .patch('/practice/tutorial', async (c) => {
    const { step } = await parseBody(c, tutorialUpdate)
    await createDb(c.env.DB)
      .update(users)
      .set({ tutorialStep: step })
      .where(eq(users.id, c.var.user.id))
    logOutcome('tutorial_step_set', { userId: c.var.user.id })
    const body: TutorialState = { step }
    return c.json(body)
  })

async function withEntries(db: Db, trip: Trip): Promise<TripWithEntries> {
  return { trip, entries: await entriesOfTrip(db, trip.id) }
}
