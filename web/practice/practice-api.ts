import { tutorialState, type TutorialStep } from '@shared/practice.ts'
import { tripWithEntries } from '@shared/trips.ts'

import { apiFetch } from '@/lib/api'

/** The account's practice trip with its entries, seeded on the first read. */
export function getPractice() {
  return apiFetch('/practice', { schema: tripWithEntries })
}

/** Replaces the practice trip with a fresh one, clearing its history and chats. */
export function resetPractice() {
  return apiFetch('/practice/reset', {
    method: 'POST',
    schema: tripWithEntries,
  })
}

export async function readTutorialStep() {
  const { step } = await apiFetch('/practice/tutorial', {
    schema: tutorialState,
  })
  return step
}

export async function writeTutorialStep(step: TutorialStep) {
  await apiFetch('/practice/tutorial', {
    method: 'PATCH',
    body: { step },
    schema: tutorialState,
  })
}
