import { previewText } from '@/features/chat/preview-text'

describe('previewText', () => {
  test.each([
    ['a dash bullet', '- **16:00–17:00** pho', '16:00–17:00 pho'],
    ['a star bullet', '* Lunch at noon', 'Lunch at noon'],
    ['a numbered item', '1. Lunch at noon', 'Lunch at noon'],
    ['a heading', '## Tomorrow', 'Tomorrow'],
    ['bold in a sentence', 'Dinner is **at 20:00**.', 'Dinner is at 20:00.'],
    ['underscore bold', 'Dinner is __at 20:00__.', 'Dinner is at 20:00.'],
    ['emphasis', 'Dinner is *late*.', 'Dinner is late.'],
    [
      'a link',
      'See [the market](https://example.com) at 20:00',
      'See the market at 20:00',
    ],
    ['inline code', 'Use `Undo` to go back', 'Use Undo to go back'],
  ])('flattens %s to plain words', (_, text, expected) => {
    expect(previewText(text)).toBe(expected)
  })

  test('drops the markers of a list flattened onto one line', () => {
    expect(previewText('Plan: * **09:00** walk * **12:00** lunch')).toBe(
      'Plan: 09:00 walk 12:00 lunch',
    )
  })

  test('drops a dash marker opening a list after a colon', () => {
    expect(previewText('Free today: - 16:00 boat - 21:00 walk')).toBe(
      'Free today: 16:00 boat - 21:00 walk',
    )
  })

  test('drops a dash marker before a bold item', () => {
    expect(
      previewText('Free today: - **16:00–17:00** boat - **21:00** walk'),
    ).toBe('Free today: 16:00–17:00 boat 21:00 walk')
  })

  test('keeps a dash between times, which is prose rather than a marker', () => {
    expect(previewText('Free 14:00 - 16:00 today')).toBe(
      'Free 14:00 - 16:00 today',
    )
  })

  test('reads a blank result as no preview', () => {
    expect(previewText('**')).toBe('')
  })
})
