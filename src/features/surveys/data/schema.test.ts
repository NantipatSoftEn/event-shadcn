import { unzipSync, strFromU8 } from 'fflate'
import { describe, expect, it } from 'vitest'
import { buildXlsx, colName } from '@/lib/xlsx'
import { liveState } from '../components/live-state'
import { textOn } from '../theme'
import type { SurveyResponse } from './api'
import {
  answersToSend,
  cloneDefinition,
  conditionMet,
  nextTarget,
  normalizeDefinition,
  OTHER,
  problemOf,
  type Question,
  questionMap,
  SUBMIT,
  type SurveyDefinition,
  visibleQuestions,
} from './schema'
import { applyFilters, excelRows, perDay, questionStat } from './stats'
import { cardVendorTemplate } from './templates'

const stars: Question = {
  id: 'q_stars',
  type: 'stars',
  title: 'ให้คะแนนงาน',
  required: true,
  scale_max: 5,
}
const why: Question = {
  id: 'q_why',
  type: 'long',
  title: 'ช่วยบอกเหตุผล',
  show_if: { question_id: 'q_stars', op: 'lte', value: 2 },
}
const role: Question = {
  id: 'q_role',
  type: 'single',
  title: 'คุณเป็น',
  required: true,
  options: [
    { id: 'o_shop', label: 'ร้านค้า' },
    { id: 'o_visitor', label: 'ผู้เข้าชม' },
  ],
  allow_other: true,
  go_to: { o_shop: 's_shop' },
}
const def: SurveyDefinition = {
  sections: [
    { id: 's_main', questions: [stars, why, role] },
    { id: 's_visitor', title: 'ผู้เข้าชม', questions: [], next: SUBMIT },
    {
      id: 's_shop',
      title: 'ร้านค้า',
      questions: [
        {
          id: 'q_grid',
          type: 'grid',
          title: 'ให้คะแนน',
          required: true,
          scale_max: 5,
          rows: [
            { id: 'r_a', label: 'ห้องน้ำ' },
            { id: 'r_b', label: 'ที่จอดรถ' },
          ],
        },
      ],
    },
  ],
}

describe('show-if conditions', () => {
  it('shows "why" only for low stars', () => {
    const s = def.sections[0]
    expect(visibleQuestions(def, s, { q_stars: 5 }).map((q) => q.id)).toEqual([
      'q_stars',
      'q_role',
    ])
    expect(visibleQuestions(def, s, { q_stars: 2 }).map((q) => q.id)).toEqual([
      'q_stars',
      'q_why',
      'q_role',
    ])
    // not answered yet: hidden
    expect(visibleQuestions(def, s, {}).map((q) => q.id)).not.toContain('q_why')
  })

  it('handles choice, multi and answered ops', () => {
    const map = questionMap(def)
    const a = { q_role: { choice: 'o_shop' } }
    expect(
      conditionMet({ question_id: 'q_role', op: 'eq', value: 'o_shop' }, map, a)
    ).toBe(true)
    expect(
      conditionMet(
        { question_id: 'q_role', op: 'neq', value: 'o_shop' },
        map,
        a
      )
    ).toBe(false)
    expect(
      conditionMet({ question_id: 'q_role', op: 'answered' }, map, a)
    ).toBe(true)
    expect(conditionMet({ question_id: 'q_role', op: 'empty' }, map, {})).toBe(
      true
    )
    // the question it pointed at is gone: show
    expect(
      conditionMet({ question_id: 'nope', op: 'eq', value: 1 }, map, {})
    ).toBe(true)
  })
})

describe('section jumps', () => {
  it('follows the option jump, the section next, then the one below', () => {
    expect(nextTarget(def, 0, { q_role: { choice: 'o_shop' } })).toBe('s_shop')
    expect(nextTarget(def, 0, { q_role: { choice: 'o_visitor' } })).toBe(
      's_visitor'
    )
    expect(nextTarget(def, 1, {})).toBe(SUBMIT)
    expect(nextTarget(def, 2, {})).toBe(SUBMIT)
  })

  it('ignores a jump to a section that no longer exists', () => {
    const broken: SurveyDefinition = {
      sections: [{ ...def.sections[0], next: 'gone' }, def.sections[1]],
    }
    expect(nextTarget(broken, 0, { q_role: { choice: 'o_visitor' } })).toBe(
      's_visitor'
    )
  })
})

describe('answer checks', () => {
  it('requires answers and the other text', () => {
    expect(problemOf(stars, undefined)?.key).toBe('required')
    expect(problemOf(role, { choice: OTHER, other: ' ' })?.key).toBe('other')
    expect(problemOf(role, { choice: OTHER, other: 'สื่อ' })).toBeNull()
  })

  it('checks multi limits, grid rows, numbers, email and phone', () => {
    const multi: Question = {
      id: 'm',
      type: 'multi',
      title: '',
      min_select: 2,
      max_select: 3,
    }
    expect(problemOf(multi, { choices: ['a'] })?.key).toBe('minSelect')
    expect(problemOf(multi, { choices: ['a', 'b', 'c', 'd'] })?.key).toBe(
      'maxSelect'
    )
    expect(problemOf(multi, { choices: ['a', 'b'] })).toBeNull()
    const grid = def.sections[2].questions[0]
    expect(problemOf(grid, { r_a: 3 })?.key).toBe('gridRows')
    expect(problemOf(grid, { r_a: 3, r_b: 4 })).toBeNull()
    const num: Question = {
      id: 'n',
      type: 'number',
      title: '',
      number_min: 1,
      number_max: 10,
    }
    expect(problemOf(num, 0)?.key).toBe('numberMin')
    expect(problemOf(num, 11)?.key).toBe('numberMax')
    expect(problemOf({ id: 'e', type: 'email', title: '' }, 'a@b')?.key).toBe(
      'email'
    )
    expect(
      problemOf({ id: 'e', type: 'email', title: '' }, 'a@b.co')
    ).toBeNull()
    expect(problemOf({ id: 'p', type: 'phone', title: '' }, '12')?.key).toBe(
      'phone'
    )
    expect(
      problemOf({ id: 'p', type: 'phone', title: '' }, '081-234-5678')
    ).toBeNull()
  })

  it('sends only what the respondent could see on their path', () => {
    const answers = {
      q_stars: 5,
      q_why: 'left over from before',
      q_role: { choice: 'o_visitor', other: 'x' },
      q_grid: { r_a: 1 },
    }
    expect(answersToSend(def, [0, 1], answers)).toEqual({
      q_stars: 5,
      q_role: { choice: 'o_visitor' },
    })
  })
})

describe('copy survey', () => {
  it('gives new ids and keeps conditions and jumps pointing at the copies', () => {
    const copy = cloneDefinition(def)
    const [main, , shop] = copy.sections
    expect(main.id).not.toBe('s_main')
    const [cStars, cWhy, cRole] = main.questions
    expect(cStars.id).not.toBe('q_stars')
    expect(cWhy.show_if?.question_id).toBe(cStars.id)
    const shopOpt = cRole.options![0].id
    expect(cRole.go_to?.[shopOpt]).toBe(shop.id)
    expect(copy.sections[1].next).toBe(SUBMIT)
  })

  it('drops deleted questions and options', () => {
    const copy = cloneDefinition({
      sections: [
        {
          id: 's',
          questions: [
            {
              ...role,
              options: [
                { id: 'o1', label: 'a', deleted: true },
                { id: 'o2', label: 'b' },
              ],
            },
            { ...stars, deleted: true },
          ],
        },
      ],
    })
    expect(copy.sections[0].questions).toHaveLength(1)
    expect(copy.sections[0].questions[0].options).toHaveLength(1)
  })
})

const resp = (
  id: string,
  at: string,
  answers: SurveyResponse['answers']
): SurveyResponse => ({
  id,
  survey_id: 's',
  created_at: at,
  answers,
  locale: 'th',
})

describe('results', () => {
  const rows = [
    resp('1', '2026-12-18T10:00:00Z', {
      q_stars: 5,
      q_role: { choice: 'o_shop' },
    }),
    resp('2', '2026-12-18T18:00:00Z', {
      q_stars: 2,
      q_why: 'ร้อน',
      q_role: { choice: OTHER, other: 'สื่อ' },
    }),
    resp('3', '2026-12-20T03:00:00Z', {
      q_stars: 4,
      q_role: { choice: 'o_visitor' },
    }),
  ]

  it('averages stars and counts choices with percentages', () => {
    const s = questionStat(stars, rows)
    expect(s.kind === 'number' && s.avg).toBeCloseTo(11 / 3)
    const c = questionStat(role, rows)
    if (c.kind !== 'choice') throw new Error('kind')
    expect(c.items.map((i) => [i.id, i.n])).toEqual([
      ['o_shop', 1],
      ['o_visitor', 1],
      [OTHER, 1],
    ])
    expect(c.others).toEqual(['สื่อ'])
  })

  it('filters by Thai day and by answer', () => {
    // 18:00 UTC on the 18th is the 19th in Thailand
    expect(
      applyFilters(def, rows, { from: '2026-12-19' }).map((r) => r.id)
    ).toEqual(['2', '3'])
    expect(
      applyFilters(def, rows, {
        answer: { question_id: 'q_stars', kind: 'range', max: 2 },
      }).map((r) => r.id)
    ).toEqual(['2'])
    expect(
      applyFilters(def, rows, {
        answer: { question_id: 'q_role', kind: 'choice', value: 'o_shop' },
      }).map((r) => r.id)
    ).toEqual(['1'])
  })

  it('fills empty days in the per-day chart', () => {
    expect(perDay(rows)).toEqual([
      { day: '2026-12-18', n: 1 },
      { day: '2026-12-19', n: 1 },
      { day: '2026-12-20', n: 1 },
    ])
  })

  it('builds Excel rows with one column per grid row', () => {
    const out = excelRows(def, rows)
    expect(out[0]).toContain('ให้คะแนน [ห้องน้ำ]')
    expect(out[0].slice(0, 3)).toEqual(['ลำดับ', 'เวลาที่ตอบ', 'ภาษา'])
    expect(out).toHaveLength(4)
    expect(out[2]).toContain('อื่นๆ: สื่อ')
  })
})

describe('xlsx', () => {
  it('names columns like Excel', () => {
    expect([0, 25, 26, 51, 52].map(colName)).toEqual([
      'A',
      'Z',
      'AA',
      'AZ',
      'BA',
    ])
  })

  it('writes a workbook with escaped inline text and numbers', () => {
    const files = unzipSync(
      buildXlsx('คำตอบ', [
        ['a', 'b'],
        ['<x & y>', 3],
      ])
    )
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml'])
    expect(sheet).toContain('&lt;x &amp; y&gt;')
    expect(sheet).toContain('<c r="B2"><v>3</v></c>')
    expect(strFromU8(files['xl/workbook.xml'])).toContain('name="คำตอบ"')
  })
})

describe('live state and theme', () => {
  const base = {
    status: 'open' as const,
    opens_at: null,
    closes_at: null,
    max_responses: null,
  }
  it('matches the database rule', () => {
    const now = new Date('2026-12-18T12:00:00Z').getTime()
    expect(liveState(base, 0, now)).toBeNull()
    expect(liveState({ ...base, status: 'draft' }, 0, now)).toBe('draft')
    expect(
      liveState({ ...base, opens_at: '2026-12-19T00:00:00Z' }, 0, now)
    ).toBe('not_yet')
    expect(
      liveState({ ...base, closes_at: '2026-12-18T11:00:00Z' }, 0, now)
    ).toBe('ended')
    expect(liveState({ ...base, max_responses: 3 }, 3, now)).toBe('full')
  })

  it('picks readable text on the theme colour', () => {
    expect(textOn('#d9232a')).toBe('#ffffff')
    expect(textOn('#f59f00')).toBe('#111111')
    expect(textOn('#212529')).toBe('#ffffff')
  })
})

describe('card vendor template', () => {
  it('is one page of 7 questions with 4 required, and fresh ids each time', () => {
    const a = cardVendorTemplate()
    const b = cardVendorTemplate()
    expect(a.sections).toHaveLength(1)
    const qs = a.sections[0].questions
    expect(qs).toHaveLength(7)
    expect(qs.filter((q) => q.required)).toHaveLength(4)
    expect(qs[0]).toMatchObject({ type: 'scale', scale_min: 0, scale_max: 10 })
    expect(qs[2].rows).toHaveLength(6)
    expect(a.sections[0].questions[0].id).not.toBe(
      b.sections[0].questions[0].id
    )
    expect(normalizeDefinition(a).sections[0].questions).toHaveLength(7)
  })
})
