import { z } from 'zod'

// `GET /practice` and `POST /practice/reset` answer `tripWithEntries` from
// `./trips.ts`, the account's own practice trip with its live entries. No
// shared read lists that trip, and no other account can read or write it.

/** The steps the tutorial walks: add, undo, talk, and the clock's check. */
export const TUTORIAL_STEPS = 4

/**
 * How many tutorial steps the account has passed, where `TUTORIAL_STEPS`
 * means finished or skipped. Writing 0 starts it over.
 */
export const tutorialStep = z.number().int().min(0).max(TUTORIAL_STEPS)
export type TutorialStep = z.infer<typeof tutorialStep>

/** The account's tutorial progress, with `step` null before it ever opened. */
export const tutorialState = z.strictObject({
  step: tutorialStep.nullable(),
})
export type TutorialState = z.infer<typeof tutorialState>

/** Sets the account's own progress, so a retry writes the same value. */
export const tutorialUpdate = z.strictObject({ step: tutorialStep })
export type TutorialUpdate = z.infer<typeof tutorialUpdate>
