import { suggestedZone } from '@/features/trips/zone-options'

const zones = [
  { value: 'Asia/Saigon', label: 'Ho Chi Minh, Saigon (GMT+7)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (GMT+9)' },
  { value: 'Europe/Paris', label: 'Paris (GMT+1)' },
]

describe('suggestedZone', () => {
  it('suggests the one zone a currency is spent in', () => {
    expect(suggestedZone('JPY', zones)?.value).toBe('Asia/Tokyo')
  })

  it('finds the zone under the old name a runtime keeps', () => {
    expect(suggestedZone('VND', zones)?.value).toBe('Asia/Saigon')
  })

  it.each(['EUR', 'USD'])(
    'suggests nothing for %s, spent across zones',
    (code) => {
      expect(suggestedZone(code, zones)).toBeUndefined()
    },
  )

  it('suggests nothing when the zone is not offered', () => {
    expect(suggestedZone('KRW', zones)).toBeUndefined()
  })
})
