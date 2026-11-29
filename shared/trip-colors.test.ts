import { leastUsedColor } from './trip-colors.ts'

describe('leastUsedColor', () => {
  it('gives the first trip the first color in the palette', () => {
    expect(leastUsedColor([])).toBe('teal')
  })

  it('picks a color no trip holds yet over one already held', () => {
    expect(leastUsedColor(['teal', 'amber'])).toBe('plum')
  })

  it('breaks a tie by palette order rather than by the order trips came', () => {
    expect(leastUsedColor(['olive', 'rose', 'cobalt', 'plum', 'amber'])).toBe(
      'teal',
    )
  })

  it('returns to the least held color once every color is taken', () => {
    expect(
      leastUsedColor([
        'teal',
        'amber',
        'plum',
        'cobalt',
        'rose',
        'olive',
        'teal',
        'amber',
      ]),
    ).toBe('plum')
  })
})
