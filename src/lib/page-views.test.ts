import { describe, expect, it } from 'vitest'
import { pageOfPath, visitorId } from './page-views'

describe('pageOfPath', () => {
  it('counts customer pages', () => {
    expect(pageOfPath('/')).toEqual({ page: 'home', key: null })
    expect(pageOfPath('/book')).toEqual({ page: 'home', key: null })
    expect(pageOfPath('/book/mayucard7')).toEqual({
      page: 'book',
      key: 'mayucard7',
    })
    expect(pageOfPath('/book/mayucard7/')).toEqual({
      page: 'book',
      key: 'mayucard7',
    })
    expect(pageOfPath('/pay')).toEqual({ page: 'pay', key: null })
    expect(pageOfPath('/pay/abc')).toEqual({ page: 'pay', key: 'abc' })
  })

  it('skips the back office and unknown pages', () => {
    expect(pageOfPath('/admin')).toBeNull()
    expect(pageOfPath('/admin/book/mayucard7')).toBeNull()
    expect(pageOfPath('/admin/sign-in')).toBeNull()
    expect(pageOfPath('/404')).toBeNull()
  })
})

describe('visitorId', () => {
  it('stays the same in this browser', () => {
    localStorage.removeItem('mc-visitor-id')
    const a = visitorId()
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(visitorId()).toBe(a)
  })
})
