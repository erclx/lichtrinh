import { z } from 'zod'

/**
 * The six deep hues a trip is drawn in. The order is the palette order, so
 * the first trip takes the first and a tie goes to the earlier one.
 */
export const tripColor = z.enum([
  'teal',
  'amber',
  'plum',
  'cobalt',
  'rose',
  'olive',
])
export type TripColor = z.infer<typeof tripColor>

/** The color the fewest of `colors` hold, so a new trip stands apart. */
export function leastUsedColor(colors: readonly TripColor[]): TripColor {
  const held = new Map<TripColor, number>()
  for (const color of colors) held.set(color, (held.get(color) ?? 0) + 1)
  let least: TripColor = tripColor.options[0]
  for (const color of tripColor.options) {
    if ((held.get(color) ?? 0) < (held.get(least) ?? 0)) least = color
  }
  return least
}
