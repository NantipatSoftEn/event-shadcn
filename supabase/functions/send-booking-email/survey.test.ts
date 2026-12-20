import { describe, expect, it } from 'vitest'
import { missingSurvey, renderSurvey, type SurveyEmail, subjectSurvey } from './survey.ts'

const mail = (over: Partial<SurveyEmail> = {}): SurveyEmail => ({
  event: {
    name: 'MAYUCARD 7',
    venue: 'Terminal 21 Rama 3',
    starts_at: '2026-12-19T05:00:00Z',
    ends_at: '2026-12-20T15:00:00Z',
  },
  shops: [
    {
      booking_no: 'MC261205-AB12C',
      shop_name: 'ร้านการ์ด <b>X</b>',
      customer_name: 'สมชาย',
      booths: ['A01', 'A02'],
    },
  ],
  survey_title: 'แบบประเมินร้านค้า',
  url: 'https://event.impiko.com/survey/abc123?r=tok',
  ...over,
})

describe('survey email', () => {
  it('has the event and shop in the subject', () => {
    expect(subjectSurvey(mail())).toBe(
      'ขอเชิญทำแบบประเมินงาน MAYUCARD 7 – ร้านการ์ด <b>X</b>'
    )
    expect(subjectSurvey(mail(), 'en')).toBe(
      'Tell us about MAYUCARD 7 – ร้านการ์ด <b>X</b>'
    )
  })

  it('escapes shop names and links the personal url', () => {
    const { html, text } = renderSurvey(mail(), 'https://x/logo.png')
    expect(html).not.toContain('<b>X</b>')
    expect(html).toContain('ร้านการ์ด &lt;b&gt;X&lt;/b&gt;')
    expect(html).toContain('href="https://event.impiko.com/survey/abc123?r=tok"')
    expect(html).toContain('ทำแบบประเมิน')
    expect(html).toContain('A01, A02')
    expect(text).toContain('https://event.impiko.com/survey/abc123?r=tok')
  })

  it('lists every booking of one email and shows the admin note', () => {
    const m = mail({
      note: 'ตอบภายใน 31 ธ.ค. <ลุ้นรางวัล>',
      shops: [
        { booking_no: 'B1', shop_name: 'Shop A', customer_name: 'a', booths: ['A01'] },
        { booking_no: 'B2', shop_name: 'Shop B', customer_name: 'a', booths: ['B07'] },
      ],
    })
    const { html, subject } = renderSurvey(m, undefined, 'zh-Hant')
    expect(subject).toContain('Shop A, Shop B')
    expect(html).toContain('B1')
    expect(html).toContain('B07')
    expect(html).toContain('&lt;ลุ้นรางวัล&gt;')
    expect(html).toContain('填寫問卷')
  })

  it('needs a link and a booking', () => {
    expect(missingSurvey(mail())).toEqual([])
    expect(missingSurvey(mail({ url: '', shops: [] }))).toEqual([
      'ลิงก์แบบประเมิน',
      'การจอง',
    ])
  })
})
