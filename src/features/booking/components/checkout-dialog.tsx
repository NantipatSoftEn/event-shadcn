import { useEffect, useMemo, useState } from 'react'
import { Copy, ImagePlus, Loader2, WandSparkles, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { profileOf, useSession } from '@/features/auth/admin-auth'
import type { BoothTable, McEvent, Zone } from '@/features/events/data/types'
import {
  type BookingForm,
  type CreatedBooking,
  friendlyError,
  priceOf,
  useCreateBooking,
} from '../api'
import { DEV_MODE, devFill } from '../dev-fill'
import { DevSlipToggle } from '../dev-slip'
import { checkLogo, LOGO_MIN } from '../logo-check'
import { type PayChoice, plannedAmount, summarize } from '../payment'
import { isPhone } from '../phone'
import { PayChoiceBox } from './pay-choice'
import { PaymentResult } from './payment-result'

type Props = {
  open: boolean
  onOpenChange: (o: boolean) => void
  event: McEvent
  tables: BoothTable[]
  zones: Zone[]
  onBooked: () => void
  /** fill the form from the signed-in user; off in the back office, where that is the admin */
  prefill?: boolean
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 8 * 1024 * 1024

const emptyForm = (event: McEvent): BookingForm => ({
  shop_name: '',
  customer_name: '',
  phone: '',
  email: '',
  line_id: '',
  product_category: event.product_categories[0] ?? '',
  needs_power: false,
  note: '',
})

/** Contact details a signed-in customer used last time, kept on this device. */
type SavedContact = Pick<
  BookingForm,
  'shop_name' | 'customer_name' | 'phone' | 'email' | 'line_id'
>
const contactKey = (userId: string) => `mayucard.contact.${userId}`

function loadContact(userId: string): Partial<SavedContact> {
  try {
    return JSON.parse(localStorage.getItem(contactKey(userId)) ?? '{}')
  } catch {
    return {}
  }
}

function saveContact(userId: string, f: BookingForm) {
  const { shop_name, customer_name, phone, email, line_id } = f
  try {
    localStorage.setItem(
      contactKey(userId),
      JSON.stringify({ shop_name, customer_name, phone, email, line_id })
    )
  } catch {
    // storage full or blocked: nothing to remember, booking still works
  }
}

export function CheckoutDialog(props: Props) {
  const [done, setDone] = useState<CreatedBooking | null>(null)
  return (
    <Dialog
      open={props.open}
      onOpenChange={(o) => {
        props.onOpenChange(o)
        if (!o) setDone(null)
      }}
    >
      <DialogContent className='max-h-[92svh] gap-0 overflow-y-auto p-0 sm:max-w-lg'>
        {done ? (
          <Done
            booking={done}
            event={props.event}
            onClose={() => {
              setDone(null)
              props.onOpenChange(false)
            }}
          />
        ) : (
          props.open && (
            <BookingFormView
              {...props}
              onDone={(b) => {
                setDone(b)
                props.onBooked()
              }}
            />
          )
        )}
      </DialogContent>
    </Dialog>
  )
}

function BookingFormView({
  event,
  tables,
  zones,
  onOpenChange,
  onDone,
  prefill = true,
}: Props & { onDone: (b: CreatedBooking) => void }) {
  const [f, setF] = useState<BookingForm>(() => emptyForm(event))
  const [slip, setSlip] = useState<File | null>(null)
  const [logo, setLogo] = useState<File | null>(null)
  const [tried, setTried] = useState(false)
  const [payChoice, setPayChoice] = useState<PayChoice>('full')
  const [payTyped, setPayTyped] = useState('')
  const create = useCreateBooking()
  const { t, money, locale } = useI18n()
  const { user: signedIn } = useSession()
  const user = prefill ? signedIn : null
  // Signed in with Google: fill empty fields from last booking, then from the Google profile.
  // Done once per account while rendering (not in an effect), so later edits are kept.
  const [filledFor, setFilledFor] = useState<string | null>(null)
  if (user && filledFor !== user.id) {
    setFilledFor(user.id)
    const saved = loadContact(user.id)
    const google = profileOf(user)
    setF((p) => ({
      ...p,
      shop_name: p.shop_name || saved.shop_name || '',
      customer_name: p.customer_name || saved.customer_name || google.name,
      phone: p.phone || saved.phone || '',
      email: p.email || saved.email || google.email,
      line_id: p.line_id || saved.line_id || '',
    }))
  }
  const [filling, setFilling] = useState(false)
  const autoFill = async () => {
    setFilling(true)
    try {
      const d = await devFill(event)
      setF(d.form)
      setSlip(d.slip)
      setLogo(d.logo)
    } finally {
      setFilling(false)
    }
  }
  const set =
    <K extends keyof BookingForm>(k: K) =>
    (v: BookingForm[K]) =>
      setF((p) => ({ ...p, [k]: v }))

  const tablesTotal = tables.reduce((s, tb) => s + priceOf(tb, zones), 0)
  // electricity is charged once per shop (booking), whatever the number of tables
  const power = f.needs_power ? event.power_fee : 0
  const total = tablesTotal + power
  const summary = summarize(total, 0, event.installment_min_percent)
  const plan = plannedAmount(payChoice, payTyped, summary, t, locale)
  const phone = f.phone.replace(/[\s-]/g, '')
  const errors = {
    shop_name: !f.shop_name.trim() && t('co.err.shop'),
    customer_name: !f.customer_name.trim() && t('co.err.name'),
    // Thai numbers, or international ones for customers from abroad
    phone: !isPhone(phone) && t('co.err.phone'),
    email: !/^\S+@\S+\.\S+$/.test(f.email.trim()) && t('co.err.email'),
    // the amount only matters when a slip is attached now; without one the customer pays later
    pay: slip && plan.error ? plan.error : (false as const),
  }
  const firstError = Object.values(errors).find(Boolean)
  const err = (k: keyof typeof errors) => tried && errors[k]

  const single = tables.length === 1 ? tables[0] : null
  const singleZone = single && zones.find((z) => z.id === single.zone_id)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (firstError) return toast.error(firstError)
    create.mutate(
      {
        eventId: event.id,
        tableIds: tables.map((tb) => tb.id),
        form: { ...f, phone, email: f.email.trim() },
        slip,
        slipAmount: slip ? plan.amount : null,
        logo,
        locale,
      },
      {
        onSuccess: (b) => {
          if (user) saveContact(user.id, { ...f, phone, email: f.email.trim() })
          onDone(b)
        },
        onError: (e) => toast.error(friendlyError(e.message, locale)),
      }
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogHeader className='sticky top-0 z-10 border-b bg-background px-6 pt-6 pb-4 text-start'>
        {DEV_MODE && (
          <button
            type='button'
            title='กรอกข้อมูลทดสอบ (dev mode)'
            aria-label='กรอกข้อมูลทดสอบ'
            onClick={autoFill}
            disabled={filling}
            className='absolute end-12 top-4 rounded-md p-1.5 text-muted-foreground/40 transition hover:bg-muted hover:text-amber-500'
          >
            {filling ? (
              <Loader2 className='size-4 animate-spin' />
            ) : (
              <WandSparkles className='size-4' />
            )}
          </button>
        )}
        <DialogTitle className='text-xl'>
          {single
            ? t('co.oneTable', { code: single.code })
            : t('co.nTables', { n: tables.length })}
        </DialogTitle>
        <DialogDescription>
          {single
            ? `${singleZone?.name ?? ''} · ${money(tablesTotal)}`
            : tables.map((tb) => tb.code).join(', ')}
        </DialogDescription>
      </DialogHeader>

      <div className='grid gap-4 px-6 py-5'>
        <Field id='f-shop' label={t('co.shop')} error={err('shop_name')}>
          <Input
            id='f-shop'
            value={f.shop_name}
            onChange={(e) => set('shop_name')(e.target.value)}
            aria-invalid={!!err('shop_name')}
          />
        </Field>
        <div className='grid grid-cols-2 gap-3'>
          <Field
            id='f-name'
            label={t('co.contact')}
            error={err('customer_name')}
          >
            <Input
              id='f-name'
              autoComplete='name'
              value={f.customer_name}
              onChange={(e) => set('customer_name')(e.target.value)}
              aria-invalid={!!err('customer_name')}
            />
          </Field>
          <Field id='f-phone' label={t('co.phone')} error={err('phone')}>
            <Input
              id='f-phone'
              type='tel'
              inputMode='tel'
              autoComplete='tel'
              value={f.phone}
              onChange={(e) => set('phone')(e.target.value)}
              aria-invalid={!!err('phone')}
            />
          </Field>
        </div>
        <div className='grid grid-cols-2 gap-3'>
          <Field id='f-email' label={t('co.email')} error={err('email')}>
            <Input
              id='f-email'
              type='email'
              autoComplete='email'
              value={f.email}
              onChange={(e) => set('email')(e.target.value)}
              aria-invalid={!!err('email')}
            />
          </Field>
          <Field id='f-line' label={t('co.line')} optional>
            <Input
              id='f-line'
              value={f.line_id}
              onChange={(e) => set('line_id')(e.target.value)}
            />
          </Field>
        </div>
        {event.product_categories.length > 0 && (
          <Field id='f-cat' label={t('co.category')}>
            <Select
              value={f.product_category}
              onValueChange={set('product_category')}
            >
              <SelectTrigger id='f-cat' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {event.product_categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        {event.power_fee > 0 && (
          <label
            htmlFor='f-power'
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors',
              f.needs_power && 'border-amber-500 bg-amber-500/10'
            )}
          >
            <Checkbox
              id='f-power'
              checked={f.needs_power}
              onCheckedChange={(v) => set('needs_power')(v === true)}
            />
            <Zap className='size-4 text-amber-500' />
            <span className='font-medium'>
              {t('co.power', { amount: money(event.power_fee) })}
            </span>
          </label>
        )}
        <Field id='f-note' label={t('co.note')} optional>
          <Textarea
            id='f-note'
            rows={2}
            placeholder={t('co.notePlaceholder')}
            value={f.note}
            onChange={(e) => set('note')(e.target.value)}
          />
        </Field>

        <BankBox
          event={event}
          total={total}
          power={power}
          tablesTotal={tablesTotal}
          payNow={plan.error ? null : plan.amount}
        />
        <PayChoiceBox
          id='f-pay'
          summary={summary}
          dueAt={event.installment_due_at}
          choice={payChoice}
          onChoice={setPayChoice}
          typed={payTyped}
          onTyped={setPayTyped}
          showError={tried && !!slip}
        />

        <FilePick
          id='f-slip'
          label={t('co.slip')}
          hint={t('co.slipHint')}
          placeholder='SLIP'
          file={slip}
          onChange={setSlip}
        />
        {!slip && (
          <p className='-mt-2 text-xs text-muted-foreground'>
            {t('co.noSlipNote')}
          </p>
        )}
        <DevSlipToggle />
        <FilePick
          id='f-logo'
          label={t('co.logo')}
          hint={t('co.logoHint')}
          placeholder='LOGO'
          file={logo}
          onChange={setLogo}
          check={(file) => checkLogo(file, t)}
        />
        <p className='-mt-2 text-xs text-muted-foreground'>
          {t('co.logoNote', { min: LOGO_MIN })}
        </p>
      </div>

      <div className='sticky bottom-0 grid grid-cols-2 gap-3 border-t bg-background px-6 py-4'>
        <Button
          type='button'
          variant='outline'
          size='lg'
          className='rounded-full'
          onClick={() => onOpenChange(false)}
        >
          {t('co.cancel')}
        </Button>
        <Button
          type='submit'
          size='lg'
          className='rounded-full'
          disabled={create.isPending}
        >
          {create.isPending && <Loader2 className='animate-spin' />}
          {t('co.confirm')}
        </Button>
      </div>
    </form>
  )
}

function Field({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string
  label: string
  optional?: boolean
  error?: string | false
  children: React.ReactNode
}) {
  const { t } = useI18n()
  return (
    <div className='grid gap-1.5'>
      <Label htmlFor={id}>
        {label}
        {optional ? (
          <span className='font-normal text-muted-foreground'>
            {t('co.optional')}
          </span>
        ) : (
          <span className='text-destructive'>*</span>
        )}
      </Label>
      {children}
      {error && <p className='text-xs text-destructive'>{error}</p>}
    </div>
  )
}

function BankBox({
  event,
  total,
  power,
  tablesTotal,
  payNow,
}: {
  event: McEvent
  total: number
  power: number
  tablesTotal: number
  /** installments: what the customer chose to transfer now (null while the amount is invalid) */
  payNow: number | null
}) {
  const { t, money, num } = useI18n()
  const copy = (text: string, done: string) =>
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success(done))
      .catch(() => toast.error(t('copyFailed')))
  const hasBank = event.bank_account_no || event.bank_name
  return (
    <div className='grid gap-3 rounded-xl border bg-muted/40 p-4'>
      <div className='text-xs text-muted-foreground'>
        {t('bank.transferTo')}
      </div>
      {hasBank ? (
        <div className='grid gap-1'>
          <div className='flex flex-wrap items-center gap-2 font-semibold'>
            {event.bank_name}
            {event.bank_account_no && (
              <>
                <span className='font-mono text-lg tracking-wide'>
                  {event.bank_account_no}
                </span>
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  className='h-7 rounded-full px-3 text-xs'
                  onClick={() =>
                    copy(
                      event.bank_account_no!.replace(/\D/g, ''),
                      t('bank.copiedAccount')
                    )
                  }
                >
                  <Copy className='size-3' /> {t('bank.copy')}
                </Button>
              </>
            )}
          </div>
          {event.bank_account_name && (
            <div className='text-sm text-muted-foreground'>
              {t('bank.accountName', { name: event.bank_account_name })}
            </div>
          )}
        </div>
      ) : (
        <div className='text-sm whitespace-pre-line'>
          {event.bank_info || t('bank.none')}
        </div>
      )}
      <div className='grid gap-1 border-t pt-3 text-sm'>
        <Row label={t('bank.tables')} value={money(tablesTotal)} />
        {power > 0 && <Row label={t('bank.power')} value={money(power)} />}
        {payNow != null && payNow !== total && (
          <Row label={t('bank.grand')} value={money(total)} />
        )}
        <div className='flex items-baseline justify-between pt-1'>
          <span className='font-medium'>
            {payNow != null && payNow !== total
              ? t('bank.payThis')
              : t('bank.payDue')}
          </span>
          <span className='flex items-center gap-2'>
            <span className='text-2xl font-bold tabular-nums'>
              {num(payNow ?? total)}
            </span>
            {t('unit.baht')}
            <button
              type='button'
              aria-label={t('bank.copyAmountAria')}
              className='text-muted-foreground hover:text-foreground'
              onClick={() =>
                copy(String(payNow ?? total), t('bank.copiedAmount'))
              }
            >
              <Copy className='size-3.5' />
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className='flex justify-between text-muted-foreground'>
    <span>{label}</span>
    <span className='tabular-nums'>{value}</span>
  </div>
)

function FilePick({
  id,
  label,
  hint,
  placeholder,
  file,
  onChange,
  error,
  check,
}: {
  id: string
  label: string
  hint: string
  placeholder: string
  file: File | null
  onChange: (f: File | null) => void
  error?: string | false
  /** extra check on the picked file; returns an error message or null */
  check?: (f: File) => Promise<string | null>
}) {
  const { t } = useI18n()
  // the preview follows the file, so a file set from outside (auto-fill) shows too
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url]
  )
  const pick = async (f: File | null) => {
    if (f && !IMAGE_TYPES.includes(f.type)) return toast.error(t('file.types'))
    if (f && f.size > MAX_BYTES) return toast.error(t('file.tooBig'))
    const problem = f && check ? await check(f) : null
    if (problem) return toast.error(problem)
    onChange(f)
  }
  return (
    <div className='grid gap-2'>
      <Label htmlFor={id}>
        {label}{' '}
        <span className='font-normal text-muted-foreground'>({hint})</span>
      </Label>
      <label
        htmlFor={id}
        className={cn(
          'flex cursor-pointer items-center gap-4 rounded-xl border border-dashed p-3 transition-colors hover:bg-muted/50',
          error && 'border-destructive bg-destructive/5'
        )}
      >
        <span className='flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/40 text-xs tracking-widest text-muted-foreground'>
          {url ? (
            <img src={url} alt='' className='size-full object-cover' />
          ) : (
            placeholder
          )}
        </span>
        <span className='min-w-0 flex-1 text-sm'>
          {file ? (
            <>
              <span className='block truncate font-medium'>{file.name}</span>
              <span className='text-xs text-muted-foreground'>
                {(file.size / 1024 / 1024).toFixed(1)} MB · {t('file.change')}
              </span>
            </>
          ) : (
            <span className='flex items-center gap-2 text-muted-foreground'>
              <ImagePlus className='size-4' /> {t('file.pick')}
            </span>
          )}
        </span>
        {file && (
          <button
            type='button'
            className='text-xs text-muted-foreground underline'
            onClick={(e) => {
              e.preventDefault()
              pick(null)
            }}
          >
            {t('file.remove')}
          </button>
        )}
      </label>
      <input
        id={id}
        type='file'
        accept={IMAGE_TYPES.join(',')}
        className='sr-only'
        onChange={(e) => {
          pick(e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
      />
      {error && <p className='text-xs text-destructive'>{error}</p>}
    </div>
  )
}

function Done({
  booking,
  event,
  onClose,
}: {
  booking: CreatedBooking
  event: McEvent
  onClose: () => void
}) {
  return (
    <div className='grid gap-3 px-6 py-8'>
      <PaymentResult
        token={booking.pay_token}
        bookingNo={booking.booking_no}
        total={booking.total_amount}
        initial={booking.verify}
        noSlip={!booking.verify}
        minPercent={event.installment_min_percent}
        dueAt={event.installment_due_at}
        title={(t) => <DialogTitle className='text-xl'>{t}</DialogTitle>}
        description={(t) => <DialogDescription>{t}</DialogDescription>}
        onClose={onClose}
      />
    </div>
  )
}
