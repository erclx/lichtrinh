import type { Language } from './auth.ts'

// The Worker writes the practice trip as stored data, so its words cannot
// live with the app's own translation files. Every place in it is invented,
// and a missing language fails `tsc`.

export interface PracticeWords {
  trip: string
  walk: string
  lunch: string
}

export const PRACTICE_TEXT = {
  vi: { trip: 'Chuyến tập', walk: 'Dạo phố cổ', lunch: 'Ăn trưa' },
  en: { trip: 'Practice trip', walk: 'Old quarter walk', lunch: 'Lunch' },
} as const satisfies Record<Language, PracticeWords>
