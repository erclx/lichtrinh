import {
  endFor,
  lengthOptions,
  startTimes,
  stepLength,
  wheelMinutes,
} from './lengths'

describe('startTimes', () => {
  it('offers every half hour of the day from midnight', () => {
    expect(startTimes.slice(0, 3)).toEqual(['00:00', '00:30', '01:00'])
    expect(startTimes).toHaveLength(48)
    expect(startTimes.at(-1)).toBe('23:30')
  })
})

describe('wheelMinutes', () => {
  it('offers the hour in 5-minute steps', () => {
    expect(wheelMinutes(15)).toEqual([
      0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55,
    ])
  })

  it('adds a start minute off the step in order', () => {
    expect(wheelMinutes(7).slice(0, 4)).toEqual([0, 5, 7, 10])
  })
})

describe('endFor', () => {
  it('ends on the same day when the length fits before midnight', () => {
    expect(endFor('15:00', 90)).toEqual({ time: '16:30', daysLater: 0 })
  })

  it('ends at midnight on the next day', () => {
    expect(endFor('23:00', 60)).toEqual({ time: '00:00', daysLater: 1 })
  })

  it('runs past midnight into the next day', () => {
    expect(endFor('23:55', 15)).toEqual({ time: '00:10', daysLater: 1 })
  })
})

describe('lengthOptions', () => {
  it('offers the four quick lengths for a new entry', () => {
    expect(lengthOptions()).toEqual([30, 60, 120, 180])
  })

  it('adds an entry length that is none of the four in order', () => {
    expect(lengthOptions(150)).toEqual([30, 60, 120, 150, 180])
  })
})

describe('stepLength', () => {
  it('adds and removes an hour', () => {
    expect(stepLength(255, 'hours', 1)).toBe(315)
    expect(stepLength(255, 'hours', -1)).toBe(195)
  })

  it('moves the minutes in 5-minute steps', () => {
    expect(stepLength(240, 'minutes', 1)).toBe(245)
    expect(stepLength(255, 'minutes', -1)).toBe(250)
  })

  it('lands an off-step minute on the step beside it', () => {
    expect(stepLength(67, 'minutes', 1)).toBe(70)
    expect(stepLength(67, 'minutes', -1)).toBe(65)
  })

  it('stops the hours at 23', () => {
    expect(stepLength(23 * 60 + 15, 'hours', 1)).toBeUndefined()
  })

  it('stops the minutes at 55 and at 0', () => {
    expect(stepLength(115, 'minutes', 1)).toBeUndefined()
    expect(stepLength(60, 'minutes', -1)).toBeUndefined()
  })

  it('never takes the length under 5 minutes', () => {
    expect(stepLength(5, 'minutes', -1)).toBeUndefined()
    expect(stepLength(60, 'hours', -1)).toBeUndefined()
    expect(stepLength(0, 'hours', -1)).toBeUndefined()
  })

  it('steps down from a stored length longer than a day', () => {
    expect(stepLength(25 * 60, 'hours', -1)).toBe(24 * 60)
    expect(stepLength(25 * 60, 'hours', 1)).toBeUndefined()
  })
})
