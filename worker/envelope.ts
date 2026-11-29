import type { ApiError, ApiErrorCode } from '@shared/errors.ts'
import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { z } from 'zod'

export function fail(code: ApiErrorCode, message: string): ApiError {
  return { error: { code, message } }
}

/**
 * The request body parsed by the schema. Throws an exception the app answers
 * as `400 validation_failed` for a body that is not JSON or fails the schema.
 */
export async function parseBody<S extends z.ZodType>(
  c: Context,
  schema: S,
): Promise<z.output<S>> {
  let raw: unknown
  try {
    raw = await c.req.json()
  } catch {
    throw invalidBody()
  }
  const result = schema.safeParse(raw)
  if (!result.success) throw invalidBody()
  return result.data
}

// What a calendar write's refusal answers. A caller branches on the code,
// so the status only has to be the nearest honest one.
const REFUSALS = {
  not_found: [404, 'No such record'],
  validation_failed: [400, 'Invalid request'],
  edit_conflict: [409, 'Changed since it was read, so read it again'],
  id_conflict: [409, 'That id is taken by another record'],
  entries_outside_range: [400, 'An entry would fall outside its trip'],
  currency_has_costs: [409, 'Entries carry costs in the current currency'],
  undo_conflict: [409, 'A later change touched this, so it cannot be undone'],
  already_undone: [409, 'That change is already undone'],
  assistant_unavailable: [503, 'The workspace PC is not connected'],
  assistant_busy: [409, 'The assistant is answering another message'],
  no_trip: [409, 'There is no trip for a chat to plan'],
  voice_unavailable: [503, 'Voice is not answering on the workspace PC'],
  voice_failed: [502, 'The workspace PC could not transcribe the clip'],
  not_down: [409, 'That service is answering, so nothing was sent'],
  notice_failed: [502, 'No notice went out'],
  email_unconfirmed: [409, 'Confirm that address with the mail service'],
  practice_trip: [409, 'A practice trip is reset, never deleted'],
} as const satisfies Partial<
  Record<ApiErrorCode, readonly [ContentfulStatusCode, string]>
>

export type Refusal = keyof typeof REFUSALS

export function refuse(c: Context, code: Refusal) {
  const [status, message] = REFUSALS[code]
  return c.json(fail(code, message), status)
}

/** The same refusal as a bare response, for code holding no Hono context. */
export function refusalResponse(code: Refusal) {
  const [status, message] = REFUSALS[code]
  return Response.json(fail(code, message), { status })
}

/**
 * The query string parsed by the schema. Throws an exception the app answers
 * as `400 validation_failed` for a query that fails it.
 */
export function parseQuery<S extends z.ZodType>(
  c: Context,
  schema: S,
): z.output<S> {
  const result = schema.safeParse(c.req.query())
  if (!result.success) throw invalidBody()
  return result.data
}

function invalidBody() {
  return new HTTPException(400, {
    res: Response.json(fail('validation_failed', 'Invalid request body'), {
      status: 400,
    }),
  })
}
