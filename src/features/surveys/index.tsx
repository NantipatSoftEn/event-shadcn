import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Link, useNavigate } from '@tanstack/react-router'
import { th } from 'date-fns/locale'
import {
  ClipboardList,
  Copy,
  ExternalLink,
  Link2,
  MoreHorizontal,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AdminPage } from '@/features/events/components/admin-page'
import { StatusBadge } from '@/features/events/components/status-badge'
import { useEvents } from '@/features/events/data/api'
import { CopySurveyDialog } from './components/copy-survey-dialog'
import { liveState } from './components/live-state'
import {
  BLOCK_LABEL,
  STATUS_LABEL,
  type Survey,
  surveyLink,
  useDeleteSurvey,
  useSaveSurvey,
  useSurveyCounts,
  useSurveys,
} from './data/api'
import { newQuestion, newSection } from './data/schema'
import {
  cardVendorTemplate,
  SURVEY_TEMPLATES,
  type SurveyTemplateId,
} from './data/templates'

const ALL = 'all'

export function Surveys() {
  const surveys = useSurveys()
  const counts = useSurveyCounts()
  const events = useEvents()
  const [eventId, setEventId] = useState(ALL)
  const [creating, setCreating] = useState(false)
  const [copying, setCopying] = useState<Survey | null>(null)
  const [deleting, setDeleting] = useState<Survey | null>(null)
  const del = useDeleteSurvey()

  const eventName = useMemo(
    () => new Map((events.data ?? []).map((e) => [e.id, e.name])),
    [events.data]
  )
  const rows = (surveys.data ?? []).filter(
    (s) => eventId === ALL || s.event_id === eventId
  )

  return (
    <AdminPage
      title='แบบประเมิน'
      desc='สร้างแบบประเมินของแต่ละงาน แชร์ลิงก์หรือ QR ให้ใครก็ได้ตอบ ไม่ต้องเข้าสู่ระบบ'
      actions={
        <Button onClick={() => setCreating(true)}>
          <Plus /> สร้างแบบประเมิน
        </Button>
      }
    >
      <div className='flex flex-wrap items-center gap-2'>
        <Select value={eventId} onValueChange={setEventId}>
          <SelectTrigger size='sm' className='w-64'>
            <SelectValue placeholder='ทุกงาน' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>ทุกงาน</SelectItem>
            {(events.data ?? []).map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {surveys.error && (
        <p className='text-destructive'>{surveys.error.message}</p>
      )}

      <Card className='py-0'>
        <CardContent className='px-0'>
          {surveys.isLoading ? (
            <div className='space-y-2 p-4'>
              <Skeleton className='h-10' />
              <Skeleton className='h-10' />
            </div>
          ) : rows.length === 0 ? (
            <div className='flex flex-col items-center gap-2 px-6 py-14 text-center text-muted-foreground'>
              <ClipboardList className='size-10' />
              <p>ยังไม่มีแบบประเมิน</p>
              <Button variant='outline' onClick={() => setCreating(true)}>
                <Plus /> สร้างแบบประเมินแรก
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>แบบประเมิน</TableHead>
                  <TableHead>งาน</TableHead>
                  <TableHead>สถานะ</TableHead>
                  <TableHead className='text-end'>คนตอบ</TableHead>
                  <TableHead>แก้ไขล่าสุด</TableHead>
                  <TableHead className='w-10' />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((s) => {
                  const n = counts.data?.get(s.id) ?? 0
                  const live = liveState(s, n)
                  return (
                    <TableRow key={s.id}>
                      <TableCell className='max-w-72'>
                        <Link
                          to='/admin/surveys/$surveyId'
                          params={{ surveyId: s.id }}
                          className='font-medium hover:underline'
                        >
                          {s.title || 'ไม่มีชื่อ'}
                        </Link>
                      </TableCell>
                      <TableCell className='text-muted-foreground'>
                        {eventName.get(s.event_id) ?? '—'}
                      </TableCell>
                      <TableCell>
                        <div className='flex flex-wrap items-center gap-1'>
                          <StatusBadge
                            status={s.status}
                            label={STATUS_LABEL[s.status]}
                          />
                          {live && s.status === 'open' && (
                            <span className='text-xs text-amber-600'>
                              {BLOCK_LABEL[live]}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className='text-end tabular-nums'>
                        {n.toLocaleString('th-TH')}
                        {s.max_responses ? (
                          <span className='text-muted-foreground'>
                            /{s.max_responses}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className='text-muted-foreground'>
                        {format(new Date(s.updated_at), 'd MMM yy HH:mm', {
                          locale: th,
                        })}
                      </TableCell>
                      <TableCell>
                        <RowMenu
                          survey={s}
                          onCopy={() => setCopying(s)}
                          onDelete={() => setDeleting(s)}
                        />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateSurveyDialog
        open={creating}
        onOpenChange={setCreating}
        defaultEvent={eventId === ALL ? undefined : eventId}
      />
      <CopySurveyDialog
        survey={copying}
        onOpenChange={(o) => !o && setCopying(null)}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='ลบแบบประเมินนี้?'
        desc={
          deleting
            ? `"${deleting.title}" และคำตอบทั้งหมด ${(counts.data?.get(deleting.id) ?? 0).toLocaleString('th-TH')} ชุดจะถูกลบถาวร ลิงก์เดิมจะใช้ไม่ได้`
            : ''
        }
        destructive
        confirmText='ลบถาวร'
        isLoading={del.isPending}
        handleConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast.success('ลบแล้ว')
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      />
    </AdminPage>
  )
}

function RowMenu({
  survey,
  onCopy,
  onDelete,
}: {
  survey: Survey
  onCopy: () => void
  onDelete: () => void
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='size-8'
          aria-label='เมนู'
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuItem
          onClick={() =>
            navigator.clipboard
              .writeText(surveyLink(survey.code))
              .then(() => toast.success('คัดลอกลิงก์แล้ว'))
              .catch(() => toast.error('คัดลอกไม่ได้'))
          }
        >
          <Link2 /> คัดลอกลิงก์
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`/survey/${survey.code}`} target='_blank' rel='noreferrer'>
            <ExternalLink /> เปิดหน้าแบบประเมิน
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onCopy}>
          <Copy /> คัดลอกแบบประเมิน
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant='destructive' onClick={onDelete}>
          <Trash2 /> ลบ
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function CreateSurveyDialog({
  open,
  onOpenChange,
  defaultEvent,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  defaultEvent?: string
}) {
  const events = useEvents()
  const save = useSaveSurvey()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [eventId, setEventId] = useState<string | undefined>(defaultEvent)
  const [template, setTemplate] = useState<SurveyTemplateId>('card_vendor')
  const ev = eventId ?? defaultEvent ?? events.data?.[0]?.id

  const blank = () => {
    const section = newSection()
    const first = newQuestion('stars')
    first.title = 'ความพึงพอใจโดยรวมต่องานนี้'
    first.required = true
    section.questions.push(first)
    return { sections: [section] }
  }

  const create = () => {
    if (!ev || !title.trim()) return
    save.mutate(
      {
        event_id: ev,
        title: title.trim(),
        status: 'draft',
        definition: template === 'card_vendor' ? cardVendorTemplate() : blank(),
      },
      {
        onSuccess: (s) => {
          onOpenChange(false)
          setTitle('')
          navigate({
            to: '/admin/surveys/$surveyId',
            params: { surveyId: s.id },
          })
        },
        onError: (e) => toast.error(e.message),
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>สร้างแบบประเมิน</DialogTitle>
        </DialogHeader>
        <div className='space-y-4'>
          <div className='space-y-1.5'>
            <Label>งาน</Label>
            <Select value={ev} onValueChange={setEventId}>
              <SelectTrigger className='w-full'>
                <SelectValue placeholder='เลือกงาน' />
              </SelectTrigger>
              <SelectContent>
                {(events.data ?? []).map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='sv-title'>ชื่อแบบประเมิน</Label>
            <Input
              id='sv-title'
              value={title}
              placeholder='เช่น แบบประเมินร้านค้า MAYUCARD 7'
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && create()}
              autoFocus
            />
          </div>
          <div className='space-y-1.5'>
            <Label>เริ่มจาก</Label>
            <RadioGroup
              value={template}
              onValueChange={(v) => setTemplate(v as SurveyTemplateId)}
              className='gap-2'
            >
              {(Object.keys(SURVEY_TEMPLATES) as SurveyTemplateId[]).map(
                (id) => (
                  <Label
                    key={id}
                    htmlFor={`sv-tpl-${id}`}
                    className='flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-primary'
                  >
                    <RadioGroupItem
                      id={`sv-tpl-${id}`}
                      value={id}
                      className='mt-0.5'
                    />
                    <span className='grid gap-0.5'>
                      <span className='font-medium'>
                        {id === 'card_vendor' && 'แบบตั้งต้น: '}
                        {SURVEY_TEMPLATES[id].label}
                      </span>
                      <span className='text-xs text-muted-foreground'>
                        {SURVEY_TEMPLATES[id].desc}
                      </span>
                    </span>
                  </Label>
                )
              )}
            </RadioGroup>
          </div>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            ยกเลิก
          </Button>
          <Button
            onClick={create}
            disabled={!ev || !title.trim() || save.isPending}
          >
            สร้าง
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
