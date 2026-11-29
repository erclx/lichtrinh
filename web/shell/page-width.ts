import { matchPath } from 'react-router'

// A grid of days or cards earns the room a wide screen gives, while a page of
// rows and sentences stays at a reading width.
const gridPages = ['/calendar', '/trips', '/trips/:tripId/budget']

/** The content column's cap for each width kind. */
export const pageWidths = {
  grid: 'max-w-[1200px]',
  read: 'max-w-[760px]',
} as const

/** How wide a route's content column runs, by the page it opens. */
export function pageWidthOf(pathname: string): keyof typeof pageWidths {
  return gridPages.some((pattern) => matchPath(pattern, pathname) !== null)
    ? 'grid'
    : 'read'
}
