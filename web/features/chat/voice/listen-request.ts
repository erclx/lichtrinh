// Long enough for a chat to load on a slow phone, short enough that a chat
// opened later by hand never starts the mic on its own.
const freshMs = 10_000

let requestedAt: number | null = null

/**
 * Asks the next message box to mount to start listening, as the docked
 * field's mic does before it opens the chat, since the box that listens is
 * not drawn until the chat opens.
 */
export function requestListen(now = Date.now()) {
  requestedAt = now
}

/** Takes a fresh request once, so a second box mounting never listens too. */
export function takeListenRequest(now = Date.now()): boolean {
  const fresh = requestedAt !== null && now - requestedAt <= freshMs
  requestedAt = null
  return fresh
}
