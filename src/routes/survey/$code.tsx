import { createFileRoute } from '@tanstack/react-router'
import { LocaleProvider } from '@/lib/i18n'
import { PublicSurveyPage } from '@/features/surveys/public'

// Public survey: anyone with the link answers, no sign-in.
export const Route = createFileRoute('/survey/$code')({
  component: PublicSurvey,
})

function PublicSurvey() {
  const { code } = Route.useParams()
  return (
    <LocaleProvider>
      <PublicSurveyPage code={code} />
    </LocaleProvider>
  )
}
