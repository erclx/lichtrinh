import type { SheetListOption } from '@/components/sheet-list'
import type { Language } from '@/i18n/resources'
import { zoneLabel } from '@/lib/zone-label'

/** The zone this device sits in, which a new trip starts on. */
export function deviceZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/**
 * Every zone `Intl` knows, labeled with its city and its offset at `at`, such
 * as `Ho Chi Minh (GMT+7)`, in alphabetical order of the label. The device's
 * own zone and `kept`, a trip's saved zone, join the list when the runtime
 * leaves them out, as some do for UTC or a zone's newer name.
 */
export function zoneOptions(
  language: Language,
  at: Date,
  kept?: string,
): SheetListOption[] {
  const zones = new Set(Intl.supportedValuesOf('timeZone'))
  zones.add(deviceZone())
  if (kept !== undefined) zones.add(kept)
  const collator = new Intl.Collator(language)
  return [...zones]
    .map((zone) => ({ value: zone, label: zoneLabel(zone, language, at) }))
    .sort((a, b) => collator.compare(a.label, b.label))
}

// A currency spent in one zone alone, such as the dong. One spanning several,
// such as the euro or the dollar, has no entry, so nothing guesses a clock.
// A zone is listed under both names where runtimes differ on which they keep.
const zoneByCurrency: Record<string, readonly string[]> = {
  VND: ['Asia/Ho_Chi_Minh', 'Asia/Saigon'],
  JPY: ['Asia/Tokyo'],
  KRW: ['Asia/Seoul'],
  THB: ['Asia/Bangkok'],
  SGD: ['Asia/Singapore'],
  HKD: ['Asia/Hong_Kong'],
  TWD: ['Asia/Taipei'],
  PHP: ['Asia/Manila'],
  KHR: ['Asia/Phnom_Penh'],
  LAK: ['Asia/Vientiane'],
  CNY: ['Asia/Shanghai'],
  INR: ['Asia/Kolkata', 'Asia/Calcutta'],
  GBP: ['Europe/London'],
  CHF: ['Europe/Zurich'],
}

/**
 * The zone a trip in `currency` most likely keeps, picked from `zones`, or
 * nothing for a currency spent across several zones.
 */
export function suggestedZone(
  currency: string,
  zones: readonly SheetListOption[],
): SheetListOption | undefined {
  const names = zoneByCurrency[currency] ?? []
  return zones.find((zone) => names.includes(zone.value))
}

/**
 * Every currency `Intl` formats, labeled with its code and its name in the
 * active language, such as `VND · Vietnamese Dong`, in code order.
 */
export function currencyOptions(language: Language): SheetListOption[] {
  const names = new Intl.DisplayNames(language, { type: 'currency' })
  return Intl.supportedValuesOf('currency').map((code) => ({
    value: code,
    label: `${code} · ${names.of(code) ?? code}`,
  }))
}
