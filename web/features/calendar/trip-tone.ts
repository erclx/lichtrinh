import type { TripColor } from '@shared/trip-colors.ts'

/**
 * Each trip color's fill, written out whole so Tailwind finds every class.
 * A deep hue draws a bar or a swatch and never a band, since a light fill
 * names an entry's kind alone, per `canon/DESIGN.md`.
 */
const hueClass: Record<TripColor, string> = {
  teal: 'bg-trip-teal',
  amber: 'bg-trip-amber',
  plum: 'bg-trip-plum',
  cobalt: 'bg-trip-cobalt',
  rose: 'bg-trip-rose',
  olive: 'bg-trip-olive',
}

/**
 * The class drawing a trip's bar or swatch. A trip read from an offline cache
 * saved before trips had a color carries none, so it takes the first hue.
 */
export function tripHue(color: TripColor | undefined): string {
  return hueClass[color ?? 'teal']
}
