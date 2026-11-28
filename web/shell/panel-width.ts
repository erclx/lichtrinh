/** A resizable shell panel's range, its default, and where its width keeps. */
export interface PanelRange {
  key: string
  min: number
  max: number
  initial: number
}

export const navPanel: PanelRange = {
  key: 'lichtrinh.navWidth',
  min: 72,
  max: 240,
  initial: 188,
}

export const chatPanel: PanelRange = {
  key: 'lichtrinh.chatWidth',
  min: 260,
  max: 460,
  initial: 320,
}

/** The least width the page keeps between the two panels. */
export const pageFloor = 480

/** Under this width the sidebar shows its icons alone. */
export const narrowNavBelow = 120

export function clampWidth(range: PanelRange, width: number): number {
  if (!Number.isFinite(width)) return range.initial
  return Math.min(range.max, Math.max(range.min, Math.round(width)))
}

interface PanelWidths {
  nav: number | null
  chat: number | null
}

/**
 * The widths the panels render at in a viewport, a `null` being a panel not
 * shown. When both would crowd the page under its floor, the chat gives way
 * first and then the sidebar, each down to its least, and the stored choice
 * stays untouched so a wider window gives the width back.
 */
export function fitPanels({
  nav,
  chat,
  viewport,
}: PanelWidths & { viewport: number }): PanelWidths {
  let excess = (nav ?? 0) + (chat ?? 0) - (viewport - pageFloor)
  let fittedChat = chat
  let fittedNav = nav
  if (fittedChat !== null && excess > 0) {
    const give = Math.min(excess, fittedChat - chatPanel.min)
    fittedChat -= give
    excess -= give
  }
  if (fittedNav !== null && excess > 0) {
    fittedNav -= Math.min(excess, fittedNav - navPanel.min)
  }
  return { nav: fittedNav, chat: fittedChat }
}

// Storage can throw in a private window, where the width opens at its
// default and still holds for the visit.
export function readWidth(range: PanelRange): number {
  try {
    const stored = localStorage.getItem(range.key)
    return stored === null
      ? range.initial
      : clampWidth(range, Number.parseInt(stored, 10))
  } catch {
    return range.initial
  }
}

export function storeWidth(range: PanelRange, width: number) {
  try {
    localStorage.setItem(range.key, String(width))
  } catch {
    // The width still holds for this visit.
  }
}
