import { tripHue } from './trip-tone'

describe('tripHue', () => {
  it('draws a trip in its own hue', () => {
    expect(tripHue('plum')).toBe('bg-trip-plum')
  })

  // An offline cache saved before trips had a color hands one back without.
  it('draws a trip carrying no color in the first hue', () => {
    expect(tripHue(undefined)).toBe('bg-trip-teal')
  })
})
