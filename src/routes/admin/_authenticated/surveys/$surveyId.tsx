import z from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { SurveyEditorPage } from '@/features/surveys/editor'

const searchSchema = z.object({
  tab: z
    .enum(['build', 'settings', 'share', 'results'])
    .optional()
    .catch(undefined),
})

export const Route = createFileRoute('/admin/_authenticated/surveys/$surveyId')(
  {
    validateSearch: searchSchema,
    component: SurveyEditorPage,
  }
)
