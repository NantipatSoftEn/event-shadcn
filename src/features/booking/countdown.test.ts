import { describe, expect, it } from 'vitest'
import { splitRemaining } from './countdown'

describe('splitRemaining', () => {
  it('splits the time left into days, hours, minutes and seconds', () => {
    const left = ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000 + 999
    expect(splitRemaining(left, 0)).toEqual({
      done: false,
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
    })
  })
  it('stops at zero once the time passed', () => {
    expect(splitRemaining(1000, 5000)).toEqual({
      done: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    })
  })
})
