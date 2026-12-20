import { Monitor, ShieldAlert, Smartphone, TriangleAlert } from 'lucide-react'
import { LOCALE_SHORT, type Locale } from '@/lib/i18n/locales'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const previewWidths = {
  mobile: { label: 'มือถือ', px: 375, icon: Smartphone },
  desktop: { label: 'เดสก์ท็อป', px: 600, icon: Monitor },
} as const

export type PreviewWidth = keyof typeof previewWidths

export function WidthPicker({
  value,
  onChange,
}: {
  value: PreviewWidth
  onChange: (w: PreviewWidth) => void
}) {
  return (
    <div className='flex gap-1' role='group' aria-label='ความกว้างตัวอย่าง'>
      {(Object.keys(previewWidths) as PreviewWidth[]).map((k) => {
        const w = previewWidths[k]
        const Icon = w.icon
        return (
          <Button
            key={k}
            type='button'
            size='sm'
            variant={value === k ? 'default' : 'outline'}
            aria-pressed={value === k}
            onClick={() => onChange(k)}
          >
            <Icon />
            {w.label} {w.px}px
          </Button>
        )
      })}
    </div>
  )
}

type Preview = {
  subject: string
  html: string
  missing: string[]
  lang?: Locale
}

/** Subject line, missing-data warning and the email in a sandboxed frame. */
export function EmailFrame({
  data,
  loading,
  error,
  width,
  height = 720,
}: {
  data: Preview | undefined
  loading: boolean
  error: Error | null
  width: PreviewWidth
  height?: number
}) {
  return (
    <div className='grid gap-3'>
      {data && (
        <div className='rounded-md border bg-muted/40 px-3 py-2 text-sm'>
          {data.lang && (
            <span className='me-2 inline-flex rounded border px-1.5 text-xs font-semibold'>
              {LOCALE_SHORT[data.lang]}
            </span>
          )}
          <span className='text-muted-foreground'>หัวเรื่อง: </span>
          <span className='font-medium break-words'>{data.subject}</span>
        </div>
      )}
      {data && data.missing.length > 0 && (
        <Alert className='border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'>
          <TriangleAlert />
          <AlertDescription className='text-inherit'>
            ข้อมูลที่ต้องใช้ยังไม่ครบ: {data.missing.join(', ')}
          </AlertDescription>
        </Alert>
      )}
      {loading && !data && <Skeleton style={{ height }} />}
      {error && (
        <Alert variant='destructive'>
          <ShieldAlert />
          <AlertTitle>สร้างตัวอย่างไม่ได้</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      {data && (
        <div
          className={`overflow-x-auto transition-opacity ${loading ? 'opacity-60' : ''}`}
        >
          <iframe
            title='ตัวอย่างอีเมล'
            sandbox=''
            srcDoc={data.html}
            style={{ width: previewWidths[width].px, height }}
            className='mx-auto block max-w-none rounded-md border bg-white'
          />
        </div>
      )}
    </div>
  )
}
