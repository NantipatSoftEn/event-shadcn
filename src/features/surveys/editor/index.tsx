import { useEffect, useMemo, useState } from 'react'
import { getRouteApi, Link, useBlocker } from '@tanstack/react-router'
import { ArrowLeft, Copy, ExternalLink, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AdminPage } from '@/features/events/components/admin-page'
import { StatusBadge } from '@/features/events/components/status-badge'
import { CopySurveyDialog } from '../components/copy-survey-dialog'
import {
  STATUS_LABEL,
  type Survey,
  useSaveSurvey,
  useSurvey,
  useSurveyCounts,
} from '../data/api'
import type { SurveyDefinition } from '../data/schema'
import { SurveyResults } from '../results'
import { SurveyBuilder } from './builder'
import { type SurveySettings, settingsOf } from './settings'
import { SettingsPanel } from './settings-panel'
import { SharePanel } from './share-panel'

const route = getRouteApi('/admin/_authenticated/surveys/$surveyId')

export function SurveyEditorPage() {
  const { surveyId } = route.useParams()
  const survey = useSurvey(surveyId)
  if (survey.error)
    return (
      <AdminPage title='แบบประเมิน'>
        <p className='text-destructive'>{survey.error.message}</p>
      </AdminPage>
    )
  if (!survey.data)
    return (
      <AdminPage title='แบบประเมิน'>
        <Skeleton className='h-64' />
      </AdminPage>
    )
  return <Editor key={survey.data.id} survey={survey.data} />
}

function Editor({ survey }: { survey: Survey }) {
  const { tab = 'build' } = route.useSearch()
  const navigate = route.useNavigate()
  const counts = useSurveyCounts()
  const responses = counts.data?.get(survey.id) ?? 0
  const save = useSaveSurvey()
  const [copyOpen, setCopyOpen] = useState(false)

  const [def, setDef] = useState<SurveyDefinition>(survey.definition)
  const [settings, setSettings] = useState<SurveySettings>(() =>
    settingsOf(survey)
  )
  // saved = the last version we stored (to tell if there are unsaved edits)
  const [saved, setSaved] = useState(() =>
    JSON.stringify([survey.definition, settingsOf(survey)])
  )
  const dirty = useMemo(
    () => JSON.stringify([def, settings]) !== saved,
    [def, settings, saved]
  )

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const blocker = useBlocker({ shouldBlockFn: () => dirty, withResolver: true })

  const doSave = () => {
    if (!settings.title.trim()) {
      toast.error('ใส่ชื่อแบบประเมินก่อน')
      navigate({ search: { tab: 'settings' }, replace: true })
      return
    }
    if (
      settings.opens_at &&
      settings.closes_at &&
      settings.closes_at <= settings.opens_at
    ) {
      toast.error('เวลาปิดต้องอยู่หลังเวลาเปิด')
      navigate({ search: { tab: 'settings' }, replace: true })
      return
    }
    const untitled = def.sections
      .flatMap((s) => s.questions)
      .filter((q) => !q.deleted && !q.title.trim()).length
    save.mutate(
      {
        id: survey.id,
        ...settings,
        title: settings.title.trim(),
        definition: def,
      },
      {
        onSuccess: (s) => {
          setSaved(JSON.stringify([s.definition, settingsOf(s)]))
          setDef(s.definition)
          setSettings(settingsOf(s))
          toast.success(
            untitled
              ? `บันทึกแล้ว (มี ${untitled} ข้อที่ยังไม่มีคำถาม)`
              : 'บันทึกแล้ว'
          )
        },
        onError: (e) => toast.error(e.message),
      }
    )
  }

  // Ctrl/Cmd + S
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (dirty && !save.isPending) doSave()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const questionCount = def.sections
    .flatMap((s) => s.questions)
    .filter((q) => !q.deleted).length

  return (
    <AdminPage
      fluid
      title={
        <span className='flex flex-wrap items-center gap-3'>
          <Button asChild variant='ghost' size='icon' className='-ms-2'>
            <Link to='/admin/surveys' aria-label='กลับ'>
              <ArrowLeft />
            </Link>
          </Button>
          {settings.title || 'ไม่มีชื่อ'}
          <StatusBadge
            status={survey.status}
            label={STATUS_LABEL[survey.status]}
          />
        </span>
      }
      desc={`${questionCount} ข้อ · ${def.sections.length} หน้า · คนตอบ ${responses.toLocaleString('th-TH')} คน`}
      actions={
        <>
          <Button variant='outline' asChild>
            <a href={`/survey/${survey.code}`} target='_blank' rel='noreferrer'>
              <ExternalLink /> ดูตัวอย่าง
            </a>
          </Button>
          <Button variant='outline' onClick={() => setCopyOpen(true)}>
            <Copy /> คัดลอก
          </Button>
          <Button onClick={doSave} disabled={!dirty || save.isPending}>
            {save.isPending ? <Loader2 className='animate-spin' /> : <Save />}
            {dirty ? 'บันทึก' : 'บันทึกแล้ว'}
          </Button>
        </>
      }
    >
      <Tabs
        value={tab}
        onValueChange={(v) =>
          navigate({ search: { tab: v as typeof tab }, replace: true })
        }
        className='gap-4'
      >
        <TabsList className='self-start'>
          <TabsTrigger value='build'>คำถาม</TabsTrigger>
          <TabsTrigger value='settings'>ตั้งค่า</TabsTrigger>
          <TabsTrigger value='share'>แชร์ลิงก์ / QR</TabsTrigger>
          <TabsTrigger value='results'>
            ผลลัพธ์{responses ? ` (${responses.toLocaleString('th-TH')})` : ''}
          </TabsTrigger>
        </TabsList>
        <TabsContent value='build'>
          <SurveyBuilder
            def={def}
            onChange={setDef}
            surveyId={survey.id}
            responses={responses}
          />
        </TabsContent>
        <TabsContent value='settings'>
          <SettingsPanel
            value={settings}
            onChange={setSettings}
            surveyId={survey.id}
          />
        </TabsContent>
        <TabsContent value='share'>
          <SharePanel survey={survey} responses={responses} />
        </TabsContent>
        <TabsContent value='results'>
          <SurveyResults survey={{ ...survey, definition: def }} />
        </TabsContent>
      </Tabs>

      <CopySurveyDialog
        survey={copyOpen ? survey : null}
        onOpenChange={setCopyOpen}
      />
      <ConfirmDialog
        open={blocker.status === 'blocked'}
        onOpenChange={(o) => !o && blocker.reset?.()}
        title='ยังไม่ได้บันทึก'
        desc='มีการแก้ไขที่ยังไม่ได้บันทึก ออกจากหน้านี้แล้วการแก้ไขจะหายไป'
        confirmText='ออกโดยไม่บันทึก'
        destructive
        handleConfirm={() => blocker.proceed?.()}
      />
    </AdminPage>
  )
}
