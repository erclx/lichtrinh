import { createContext, useContext } from 'react'

/**
 * Offers Undo for a change, naming it in `message`, such as `Deleted “Lunch”`.
 * A null `changeId` shows the message alone, for news that outlives its row.
 */
export type OfferUndo = (message: string, changeId: string | null) => void

export const OfferUndoContext = createContext<OfferUndo | null>(null)

/** The offer a page calls after a save or a delete, from `UndoProvider`. */
export function useOfferUndo(): OfferUndo {
  const offer = useContext(OfferUndoContext)
  if (offer === null) {
    throw new Error('useOfferUndo needs an UndoProvider above it')
  }
  return offer
}

/**
 * Where the toast shows. The shell hands over the dock's slot, and reads
 * `shown` to give the toast the docked field's place while one shows, so a
 * tap there reaches the toast rather than the chat.
 */
export interface UndoDock {
  shown: boolean
  setSlot: (slot: HTMLElement | null) => void
}

export const UndoDockContext = createContext<UndoDock>({
  shown: false,
  setSlot: () => undefined,
})

export function useUndoDock(): UndoDock {
  return useContext(UndoDockContext)
}
