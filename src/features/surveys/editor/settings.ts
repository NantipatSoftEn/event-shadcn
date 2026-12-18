import type { Survey } from '../data/api'

export type SurveySettings = Pick<
  Survey,
  | 'event_id'
  | 'title'
  | 'description'
  | 'status'
  | 'opens_at'
  | 'closes_at'
  | 'max_responses'
  | 'one_per_device'
  | 'thank_you_text'
  | 'closed_text'
  | 'cover_url'
  | 'theme_color'
  | 'show_event_logo'
>

export const settingsOf = (s: Survey): SurveySettings => ({
  event_id: s.event_id,
  title: s.title,
  description: s.description,
  status: s.status,
  opens_at: s.opens_at,
  closes_at: s.closes_at,
  max_responses: s.max_responses,
  one_per_device: s.one_per_device,
  thank_you_text: s.thank_you_text,
  closed_text: s.closed_text,
  cover_url: s.cover_url,
  theme_color: s.theme_color,
  show_event_logo: s.show_event_logo,
})
