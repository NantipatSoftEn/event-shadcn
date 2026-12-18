import { useRef, useState } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useEvents } from '@/features/events/data/api'
import { STATUS_LABEL, type SurveyStatus, uploadSurveyImage } from '../data/api'
import { textOn } from '../theme'
import type { SurveySettings } from './settings'

/** ISO time -> the browser's local "yyyy-MM-ddTHH:mm" for datetime-local inputs. */
const toLocal = (iso: string | null | undefined) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null)

const SWATCHES = [
  '#d9232a',
  '#e8590c',
  '#f59f00',
  '#2f9e44',
  '#0c8599',
  '#1971c2',
  '#5f3dc4',
  '#c2255c',
  '#212529',
]

export function SettingsPanel({
  value,
  onChange,
  surveyId,
}: {
  value: SurveySettings
  onChange: (v: SurveySettings) => void
  surveyId: string
}) {
  const events = useEvents()
  const set = (p: Partial<SurveySettings>) => onChange({ ...value, ...p })

  return (
    <div className='mx-auto grid w-full max-w-3xl gap-4'>
      <Card>
        <CardHeader>
          <CardTitle>ข้อมูลแบบประเมิน</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='space-y-1.5'>
            <Label htmlFor='sv-title'>ชื่อแบบประเมิน</Label>
            <Input
              id='sv-title'
              value={value.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='sv-desc'>คำอธิบาย (แสดงใต้ชื่อในหน้าแรก)</Label>
            <Textarea
              id='sv-desc'
              value={value.description ?? ''}
              onChange={(e) => set({ description: e.target.value || null })}
              rows={3}
            />
          </div>
          <div className='space-y-1.5'>
            <Label>งาน</Label>
            <Select
              value={value.event_id}
              onValueChange={(event_id) => set({ event_id })}
            >
              <SelectTrigger className='w-full sm:w-80'>
                <SelectValue />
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>การรับคำตอบ</CardTitle>
          <CardDescription>
            ร่าง = ลิงก์ยังใช้ไม่ได้ (แอดมินกดดูตัวอย่างได้) · เปิดรับ =
            ใครมีลิงก์ก็ตอบได้ · ปิดรับ = เปิดลิงก์แล้วเห็นข้อความว่าปิดแล้ว
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-5'>
          <RadioGroup
            value={value.status}
            onValueChange={(v) => set({ status: v as SurveyStatus })}
            className='flex flex-wrap gap-2'
          >
            {(['draft', 'open', 'closed'] as const).map((s) => (
              <Label
                key={s}
                className='flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5'
              >
                <RadioGroupItem value={s} />
                {STATUS_LABEL[s]}
              </Label>
            ))}
          </RadioGroup>

          <div className='grid gap-3 sm:grid-cols-2'>
            <div className='space-y-1.5'>
              <Label htmlFor='sv-opens'>
                เปิดรับอัตโนมัติตั้งแต่ (ไม่บังคับ)
              </Label>
              <Input
                id='sv-opens'
                type='datetime-local'
                value={toLocal(value.opens_at)}
                onChange={(e) => set({ opens_at: fromLocal(e.target.value) })}
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='sv-closes'>
                ปิดรับอัตโนมัติเมื่อ (ไม่บังคับ)
              </Label>
              <Input
                id='sv-closes'
                type='datetime-local'
                value={toLocal(value.closes_at)}
                onChange={(e) => set({ closes_at: fromLocal(e.target.value) })}
              />
            </div>
          </div>
          <p className='-mt-3 text-xs text-muted-foreground'>
            เวลาเปิด/ปิดใช้เมื่อสถานะเป็น "เปิดรับ" เท่านั้น
          </p>

          <div className='space-y-1.5'>
            <Label htmlFor='sv-max'>
              จำกัดจำนวนคำตอบ (เว้นว่าง = ไม่จำกัด)
            </Label>
            <Input
              id='sv-max'
              type='number'
              min={1}
              className='sm:w-40'
              value={value.max_responses ?? ''}
              onChange={(e) => {
                const n = Number(e.target.value)
                set({
                  max_responses:
                    e.target.value === '' || !Number.isFinite(n) || n < 1
                      ? null
                      : Math.floor(n),
                })
              }}
            />
          </div>

          <Label className='flex items-start gap-3 font-normal'>
            <Switch
              checked={value.one_per_device}
              onCheckedChange={(one_per_device) => set({ one_per_device })}
              className='mt-0.5'
            />
            <span>
              ตอบได้ 1 ครั้งต่อเครื่อง
              <span className='block text-xs text-muted-foreground'>
                จำไว้ในเบราว์เซอร์ของผู้ตอบ
                ปิดไว้ถ้าจะตั้งเครื่องที่หน้างานให้คนต่อคิวตอบ
                (กันสแปมจากเครือข่ายเดียวกันยังทำงานเสมอ)
              </span>
            </span>
          </Label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>หน้าตา</CardTitle>
        </CardHeader>
        <CardContent className='space-y-5'>
          <Cover
            url={value.cover_url}
            surveyId={surveyId}
            onChange={(cover_url) => set({ cover_url })}
          />
          <div className='space-y-2'>
            <Label>สีหลัก (ปุ่ม แถบความคืบหน้า)</Label>
            <div className='flex flex-wrap items-center gap-2'>
              <button
                type='button'
                onClick={() => set({ theme_color: null })}
                className={`h-8 rounded-full border px-3 text-xs ${!value.theme_color ? 'ring-2 ring-ring ring-offset-2' : ''}`}
              >
                ค่าเริ่มต้น
              </button>
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type='button'
                  aria-label={c}
                  onClick={() => set({ theme_color: c })}
                  className={`size-8 rounded-full border ${value.theme_color === c ? 'ring-2 ring-ring ring-offset-2' : ''}`}
                  style={{ background: c }}
                />
              ))}
              <label className='flex items-center gap-2 text-sm'>
                <input
                  type='color'
                  value={value.theme_color ?? '#d9232a'}
                  onChange={(e) => set({ theme_color: e.target.value })}
                  className='size-8 cursor-pointer rounded border bg-transparent'
                />
                เลือกเอง
              </label>
            </div>
            {value.theme_color && (
              <span
                className='inline-block rounded-md px-3 py-1.5 text-sm font-medium'
                style={{
                  background: value.theme_color,
                  color: textOn(value.theme_color),
                }}
              >
                ตัวอย่างปุ่ม
              </span>
            )}
          </div>
          <Label className='flex items-center gap-3 font-normal'>
            <Switch
              checked={value.show_event_logo}
              onCheckedChange={(show_event_logo) => set({ show_event_logo })}
            />
            แสดงโลโก้และชื่องาน
          </Label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ข้อความ</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='space-y-1.5'>
            <Label htmlFor='sv-thanks'>หน้าขอบคุณหลังส่ง</Label>
            <Textarea
              id='sv-thanks'
              value={value.thank_you_text ?? ''}
              placeholder='เว้นว่าง = "ส่งคำตอบเรียบร้อยแล้ว" ตามภาษาของผู้ตอบ'
              onChange={(e) => set({ thank_you_text: e.target.value || null })}
              rows={3}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='sv-closed'>ข้อความเมื่อปิดรับแล้ว</Label>
            <Textarea
              id='sv-closed'
              value={value.closed_text ?? ''}
              placeholder='เช่น ขอบคุณทุกความคิดเห็น พบกันงานหน้า'
              onChange={(e) => set({ closed_text: e.target.value || null })}
              rows={2}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Cover({
  url,
  surveyId,
  onChange,
}: {
  url: string | null
  surveyId: string
  onChange: (url: string | null) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    try {
      onChange(await uploadSurveyImage(surveyId, 'cover', f))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'อัปโหลดไม่สำเร็จ')
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  return (
    <div className='space-y-2'>
      <Label>รูปหน้าปก (แนะนำแนวนอน 3:1)</Label>
      <input
        ref={ref}
        type='file'
        accept='image/*'
        className='hidden'
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {url ? (
        <div className='relative'>
          <img
            src={url}
            alt=''
            className='aspect-[3/1] w-full rounded-lg border object-cover'
          />
          <div className='absolute end-2 top-2 flex gap-1'>
            <Button
              size='sm'
              variant='secondary'
              onClick={() => ref.current?.click()}
              disabled={busy}
            >
              {busy ? <Loader2 className='animate-spin' /> : <ImagePlus />}{' '}
              เปลี่ยน
            </Button>
            <Button
              size='icon'
              variant='secondary'
              className='size-8'
              aria-label='เอาออก'
              onClick={() => onChange(null)}
            >
              <X />
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant='outline'
          onClick={() => ref.current?.click()}
          disabled={busy}
        >
          {busy ? <Loader2 className='animate-spin' /> : <ImagePlus />}{' '}
          อัปโหลดรูปหน้าปก
        </Button>
      )}
    </div>
  )
}
