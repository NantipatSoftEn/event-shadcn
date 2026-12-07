import { describe, expect, it } from 'vitest'
import { detectLocale, toLocale } from './locales'
import { en } from './messages/en'
import { th } from './messages/th'
import { zhHant } from './messages/zh-Hant'
import {
  dbError,
  formatDateIn,
  moneyIn,
  serverText,
  translate,
} from './translate'

const placeholders = (s: string) =>
  [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('messages', () => {
  it('every language has every key with the same placeholders', () => {
    for (const dict of [en, zhHant] as Record<string, string>[]) {
      for (const [key, text] of Object.entries(th)) {
        expect(dict[key], key).toBeTruthy()
        expect(placeholders(dict[key]), key).toEqual(placeholders(text))
      }
    }
  })
})

describe('translate', () => {
  it('fills placeholders and uses _one for n = 1', () => {
    expect(translate('th', 'book.bookN', { n: 2 })).toBe('จอง 2 โต๊ะ')
    expect(translate('en', 'book.bookN', { n: 2 })).toBe('Book 2 tables')
    expect(translate('en', 'book.bookN', { n: 1 })).toBe('Book 1 table')
    expect(translate('zh-Hant', 'book.bookN', { n: 1 })).toBe('預訂 1 個攤位')
  })

  it('formats money and dates per language', () => {
    expect(moneyIn('th', 1400)).toBe('1,400 บาท')
    expect(moneyIn('en', 1400)).toBe('฿1,400')
    const d = new Date(2026, 11, 19, 18, 5)
    expect(formatDateIn('th', d, 'date')).toBe('19 ธันวาคม 2026')
    expect(formatDateIn('en', d, 'date')).toBe('19 December 2026')
    expect(formatDateIn('zh-Hant', d, 'date')).toBe('2026年12月19日')
    expect(formatDateIn('th', d, 'dateTime')).toBe('19 ธ.ค. 2026 18:05 น.')
  })
})

describe('detectLocale', () => {
  it('maps browser languages', () => {
    expect(detectLocale(['zh-CN', 'en'])).toBe('zh-Hant')
    expect(detectLocale(['zh-TW'])).toBe('zh-Hant')
    expect(detectLocale(['en-US'])).toBe('en')
    expect(detectLocale(['th-TH', 'en'])).toBe('th')
    expect(detectLocale(['ja-JP'])).toBe('th')
    expect(detectLocale([])).toBe('th')
  })
  it('treats unknown codes as Thai', () => {
    expect(toLocale(null)).toBe('th')
    expect(toLocale('fr')).toBe('th')
    expect(toLocale('zh-Hant')).toBe('zh-Hant')
  })
})

describe('server messages', () => {
  it('keeps Thai as it is and translates known ones', () => {
    const msg = 'สลิปนี้เคยถูกใช้ไปแล้ว'
    expect(serverText('th', msg)).toBe(msg)
    expect(serverText('en', msg)).toBe('This slip has already been used.')
    expect(
      serverText(
        'zh-Hant',
        'ยอดในสลิป 500 บาท ไม่ตรงกับยอดที่ต้องชำระ 1500 บาท'
      )
    ).toBe('單據金額 500 泰銖與應付金額 1500 泰銖不符。')
    expect(serverText('en', 'something new')).toBe('something new')
  })
  it('maps database errors', () => {
    expect(dbError('th', 'some tables are no longer available')).toBe(
      'มีบางโต๊ะเพิ่งถูกจองไป กรุณาเลือกใหม่'
    )
    expect(dbError('en', 'event is not open for booking')).toBe(
      'This event is not open for booking yet'
    )
  })
})
