import z from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { LocaleProvider } from '@/lib/i18n'
import { PublicSurveyPage } from '@/features/surveys/public'

// r = a shop's personal link from the survey email: the answer is tied to that shop.
const searchSchema = z.object({
  r: z.string().max(64).optional().catch(undefined),
})

// Public survey: anyone with the link answers, no sign-in.
export const Route = createFileRoute('/survey/$code')({
  validateSearch: searchSchema,
  component: PublicSurvey,
})

function PublicSurvey() {
  const { code } = Route.useParams()
  const { r } = Route.useSearch()
  return (
    <LocaleProvider>
      <PublicSurveyPage code={code} invite={r ?? null} />
    </LocaleProvider>
  )
}
