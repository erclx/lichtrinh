import { tripInView } from '@/features/chat/trip-in-view'
import { aTrip } from '@/test/calendar'

const underWay = aTrip({ id: 'trip-river' })
const later = aTrip({
  id: 'trip-hills',
  startsOn: '2031-08-01',
  endsOn: '2031-08-05',
})
const midTrip = new Date('2031-05-15T03:00:00Z')

describe('tripInView', () => {
  it('reads the trip a trip page shows', () => {
    expect(tripInView('/trips/trip-hills', [underWay, later], midTrip)).toBe(
      'trip-hills',
    )
  })

  it('reads the trip a day page sits under', () => {
    expect(
      tripInView('/trips/trip-hills/days/2031-08-02', [underWay], midTrip),
    ).toBe('trip-hills')
  })

  it("reads the trip of the entry an entry's page shows", () => {
    expect(
      tripInView('/entries/entry-boat', [underWay, later], midTrip, {
        entryTripId: 'trip-hills',
      }),
    ).toBe('trip-hills')
  })

  it("falls back to today's trip while the entry's trip is unread", () => {
    expect(tripInView('/entries/entry-boat', [underWay], midTrip)).toBe(
      'trip-river',
    )
  })

  it('reads the trip covering the day Today was picked to', () => {
    expect(
      tripInView('/', [underWay, later], midTrip, {
        search: '?date=2031-08-02',
      }),
    ).toBe('trip-hills')
  })

  it("falls back to today's trip for a picked day outside every trip", () => {
    expect(
      tripInView('/', [underWay, later], midTrip, {
        search: '?date=2031-06-20',
      }),
    ).toBe('trip-river')
  })

  it('reads no picked day off a malformed date', () => {
    expect(
      tripInView('/', [underWay, later], midTrip, { search: '?date=soon' }),
    ).toBe('trip-river')
  })

  it('reads the trip under way on any other page', () => {
    expect(tripInView('/', [later, underWay], midTrip)).toBe('trip-river')
  })

  it('reads the next trip when none is under way', () => {
    expect(
      tripInView('/calendar', [later], new Date('2031-06-01T03:00:00Z')),
    ).toBe('trip-hills')
  })

  it('reads no trip on the new trip form, falling back to today', () => {
    expect(tripInView('/trips/new', [], midTrip)).toBeUndefined()
  })

  it('reads no trip when every trip has ended', () => {
    expect(
      tripInView('/', [underWay], new Date('2031-09-01T03:00:00Z')),
    ).toBeUndefined()
  })
})
