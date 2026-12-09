import { describe, expect, it } from 'vitest'
import { patchTables } from './api'
import type { BoothTable } from './types'

const t = (
  id: string,
  code: string,
  status: BoothTable['status'] = 'available'
) => ({ id, code, status }) as BoothTable

describe('patchTables', () => {
  const list = [t('1', 'A1'), t('2', 'A2'), t('3', 'B1')]

  it('updates a row in place', () => {
    const out = patchTables(list, {
      eventType: 'UPDATE',
      new: { ...t('2', 'A2'), status: 'booked' },
      old: { id: '2' },
    })
    expect(out?.map((x) => x.status)).toEqual([
      'available',
      'booked',
      'available',
    ])
    expect(list[1].status).toBe('available')
  })

  it('inserts a new row in code order', () => {
    const out = patchTables(list, {
      eventType: 'INSERT',
      new: t('4', 'A3'),
      old: {},
    })
    expect(out?.map((x) => x.code)).toEqual(['A1', 'A2', 'A3', 'B1'])
  })

  it('removes a deleted row', () => {
    const out = patchTables(list, {
      eventType: 'DELETE',
      new: {},
      old: { id: '1' },
    })
    expect(out?.map((x) => x.id)).toEqual(['2', '3'])
  })

  it('leaves an unloaded list alone', () => {
    expect(
      patchTables(undefined, { eventType: 'INSERT', new: t('9', 'Z'), old: {} })
    ).toBeUndefined()
  })
})
