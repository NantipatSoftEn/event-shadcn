import type { BlockReason, Survey } from '../data/api'

/** Same rule as survey_block_reason in the database: why the link is not taking answers now. */
export function liveState(
  s: Pick<Survey, 'status' | 'opens_at' | 'closes_at' | 'max_responses'>,
  responses: number,
  now = Date.now()
): BlockReason | null {
  if (s.status === 'draft') return 'draft'
  if (s.status === 'closed') return 'closed'
  if (s.opens_at && now < new Date(s.opens_at).getTime()) return 'not_yet'
  if (s.closes_at && now >= new Date(s.closes_at).getTime()) return 'ended'
  if (s.max_responses && responses >= s.max_responses) return 'full'
  return null
}
