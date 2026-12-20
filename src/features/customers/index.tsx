import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  Copy,
  FileSpreadsheet,
  Phone,
  Plug,
  Search,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { supabase, unwrap } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { downloadXlsx } from '@/lib/xlsx'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { AdminPage } from '@/features/events/components/admin-page'
import { ShopLogo } from '@/features/events/components/shop-logo'
import { useEvents, useLogoUrls } from '@/features/events/data/api'
import {
  baht,
  bookingStatusLabel,
  statusTone,
} from '@/features/events/data/constants'
import {
  bookingCodes,
  buildCustomers,
  type Customer,
  customerCodes,
  type CustomerBooking,
  type CustomerFilters,
  customerStats,
  DEFAULT_FILTERS,
  filterCustomers,
  isActive,
  isRepeat,
  latestStatus,
  scoped,
  type YesNo,
} from './customers'

const COLS =
  'id,booking_no,event_id,customer_name,phone,email,line_id,shop_name,product_category,needs_power,logo_path,status,total_amount,paid_amount,created_at,booking_tables(table:tables(code))'

function useCustomers() {
  return useQuery({
    queryKey: ['customers'],
    staleTime: 30 * 1000,
    queryFn: async () =>
      buildCustomers(
        unwrap(
          await supabase
            .from('bookings')
            .select(COLS)
            .order('created_at', { ascending: false })
        ) as unknown as CustomerBooking[]
      ),
  })
}

const ALL = '__all'

function FilterSelect<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: [T, string][]
  className?: string
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger size='sm' className={cn('w-auto min-w-32', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, label]) => (
          <SelectItem key={v} value={v}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const yesNo = (yes: string, no: string, all: string): [YesNo, string][] => [
  ['all', all],
  ['yes', yes],
  ['no', no],
]

function StatusBadge({ status }: { status?: CustomerBooking['status'] }) {
  if (!status) return null
  return (
    <Badge
      variant='secondary'
      className={cn('border-0 font-normal', statusTone[status])}
    >
      {bookingStatusLabel[status]}
    </Badge>
  )
}

function Stat({
  label,
  value,
  hint,
  onClick,
  active,
}: {
  label: string
  value: number
  hint?: string
  onClick?: () => void
  active?: boolean
}) {
  return (
    <Card
      className={cn(
        'gap-0 py-0 transition-colors',
        onClick && 'cursor-pointer hover:bg-muted/50',
        active && 'border-primary'
      )}
      onClick={onClick}
    >
      <CardContent className='p-4'>
        <div className='text-sm text-muted-foreground'>{label}</div>
        <div className='text-2xl font-bold tabular-nums'>
          {value.toLocaleString('th-TH')}
        </div>
        {hint && <div className='text-xs text-muted-foreground'>{hint}</div>}
      </CardContent>
    </Card>
  )
}

const copy = (text: string, what: string) =>
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success(`คัดลอก${what}แล้ว`))
    .catch(() => toast.error('คัดลอกไม่สำเร็จ'))

function ContactRow({
  label,
  value,
  href,
}: {
  label: string
  value: string | null
  href?: string
}) {
  return (
    <div className='flex items-center gap-2 py-1.5'>
      <div className='w-20 shrink-0 text-sm text-muted-foreground'>{label}</div>
      <div className='min-w-0 flex-1 text-sm break-all'>
        {value ? (
          href ? (
            <a href={href} className='underline underline-offset-2'>
              {value}
            </a>
          ) : (
            value
          )
        ) : (
          <span className='text-muted-foreground'>-</span>
        )}
      </div>
      {value && (
        <Button
          variant='ghost'
          size='icon'
          className='size-7'
          aria-label={`คัดลอก${label}`}
          onClick={() => copy(value, label)}
        >
          <Copy className='size-3.5' />
        </Button>
      )}
    </div>
  )
}

function CustomerSheet({
  customer,
  logoUrl,
  eventName,
  onOpenChange,
}: {
  customer: Customer | null
  logoUrl?: string
  eventName: (id: string) => string
  onOpenChange: (open: boolean) => void
}) {
  const c = customer
  return (
    <Sheet open={!!c} onOpenChange={onOpenChange}>
      <SheetContent className='w-full gap-0 overflow-y-auto sm:max-w-md'>
        {c && (
          <>
            <SheetHeader className='border-b'>
              <div className='flex items-center gap-3'>
                <ShopLogo url={logoUrl} name={c.shopName} className='size-14' />
                <div className='min-w-0'>
                  <SheetTitle className='text-lg break-words'>
                    {c.shopName}
                  </SheetTitle>
                  <SheetDescription>
                    จอง {c.bookings.length} ครั้ง · {c.eventIds.length} งาน
                    {isRepeat(c) && ' · ลูกค้าประจำ'}
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>
            <div className='space-y-5 p-4'>
              <section>
                <h3 className='mb-1 text-sm font-semibold'>ข้อมูลติดต่อ</h3>
                <ContactRow label='ผู้ติดต่อ' value={c.contactName} />
                <ContactRow
                  label='เบอร์โทร'
                  value={c.phone}
                  href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                />
                <ContactRow
                  label='อีเมล'
                  value={c.email}
                  href={c.email ? `mailto:${c.email}` : undefined}
                />
                <ContactRow label='LINE' value={c.lineId} />
                <ContactRow
                  label='หมวดสินค้า'
                  value={c.categories.join(', ') || null}
                />
                {c.sharedPhoneShops.length > 0 && (
                  <div className='mt-2 flex gap-2 rounded-md bg-amber-500/10 p-2 text-sm text-amber-800 dark:text-amber-300'>
                    <AlertTriangle className='mt-0.5 size-4 shrink-0' />
                    <span>
                      เบอร์นี้ใช้จองร้านอื่นด้วย:{' '}
                      {c.sharedPhoneShops.join(', ')}
                    </span>
                  </div>
                )}
              </section>
              <section>
                <h3 className='mb-2 text-sm font-semibold'>
                  การจองทั้งหมด ({c.bookings.length})
                </h3>
                <div className='space-y-2'>
                  {c.bookings.map((b) => {
                    const codes = bookingCodes(b)
                    return (
                      <Link
                        key={b.id}
                        to='/admin/bookings'
                        search={{
                          status: 'all',
                          event: b.event_id,
                          open: b.id,
                        }}
                        className='block rounded-lg border p-3 transition-colors hover:bg-muted/50'
                      >
                        <div className='flex items-center justify-between gap-2'>
                          <span className='font-mono text-sm'>
                            {b.booking_no}
                          </span>
                          <StatusBadge status={b.status} />
                        </div>
                        <div className='mt-1 text-sm text-muted-foreground'>
                          {eventName(b.event_id)}
                        </div>
                        <div className='mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm'>
                          <span>
                            โต๊ะ {codes.length ? codes.join(', ') : '-'}
                          </span>
                          <span>
                            {baht(b.paid_amount ?? 0)} / {baht(b.total_amount)}
                          </span>
                          {b.needs_power && (
                            <span className='inline-flex items-center gap-1 text-amber-600'>
                              <Plug className='size-3.5' />
                              ขอไฟ
                            </span>
                          )}
                        </div>
                        <div className='mt-1 text-xs text-muted-foreground'>
                          ผู้ติดต่อ {b.customer_name} · {b.phone} · จองเมื่อ{' '}
                          {new Date(b.created_at).toLocaleString('th-TH', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

export function Customers() {
  const events = useEvents()
  const customers = useCustomers()
  const [f, setF] = useState<CustomerFilters>(DEFAULT_FILTERS)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const set = <K extends keyof CustomerFilters>(k: K, v: CustomerFilters[K]) =>
    setF((prev) => ({ ...prev, [k]: v }))

  const all = useMemo(() => customers.data ?? [], [customers.data])
  const rows = useMemo(() => filterCustomers(all, f), [all, f])
  const stats = useMemo(() => customerStats(all, f.eventId), [all, f.eventId])
  const logos = useLogoUrls(
    all.map((c) => c.logoPath).filter((p): p is string => !!p)
  )
  const logoUrl = (c: Customer) =>
    c.logoPath ? logos.data?.get(c.logoPath) : undefined

  const eventNames = useMemo(
    () => new Map((events.data ?? []).map((e) => [e.id, e.name])),
    [events.data]
  )
  const eventName = (id: string) => eventNames.get(id) ?? '-'

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const e of events.data ?? [])
      for (const c of e.product_categories ?? []) set.add(c)
    for (const c of all) for (const cat of c.categories) set.add(cat)
    return [...set]
  }, [events.data, all])

  const dirty =
    JSON.stringify({ ...f }) !== JSON.stringify({ ...DEFAULT_FILTERS })
  const open = all.find((c) => c.key === openKey) ?? null

  const exportXlsx = () => {
    const header = [
      'ชื่อร้าน',
      'ชื่อผู้ติดต่อ',
      'เบอร์โทร',
      'อีเมล',
      'LINE',
      'หมวดสินค้า',
      'จำนวนครั้งที่จอง',
      'งาน',
      'โต๊ะ',
      'ขอไฟ',
      'สถานะล่าสุด',
      'มีโลโก้',
      'ลูกค้าประจำ',
      'เบอร์ซ้ำกับร้าน',
    ]
    const body = rows.map((c) => {
      const bookings = scoped(c, f.eventId)
      const st = latestStatus(c, f.eventId)
      const active = bookings.filter((b) => isActive(b.status))
      return [
        c.shopName,
        c.contactName,
        c.phone,
        c.email,
        c.lineId,
        c.categories.join(', '),
        c.bookings.length,
        [...new Set(bookings.map((b) => eventName(b.event_id)))].join(', '),
        customerCodes(c, f.eventId).join(', '),
        (active.length ? active : bookings).some((b) => b.needs_power)
          ? 'ขอไฟ'
          : '',
        st ? bookingStatusLabel[st] : '',
        c.logoPath ? 'มี' : 'ไม่มี',
        isRepeat(c) ? 'ใช่' : '',
        c.sharedPhoneShops.join(', '),
      ]
    })
    const stamp = new Date().toISOString().slice(0, 10)
    downloadXlsx(`mayucard-customers-${stamp}`, 'ลูกค้า', [header, ...body])
  }

  return (
    <AdminPage
      title='ลูกค้า'
      desc='ร้านค้าทั้งหมดที่เคยจองในระบบ รวมตามชื่อร้าน'
      actions={
        <Button variant='outline' onClick={exportXlsx} disabled={!rows.length}>
          <FileSpreadsheet />
          ดาวน์โหลด Excel ({rows.length})
        </Button>
      }
    >
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <Stat
          label='ลูกค้าที่ใช้งานอยู่'
          value={stats.active}
          hint='มีการจองที่ยังไม่ยกเลิก'
          active={
            f.status === 'active' && f.repeat === 'all' && f.logo === 'all'
          }
          onClick={() =>
            setF((p) => ({
              ...p,
              status: 'active',
              repeat: 'all',
              logo: 'all',
            }))
          }
        />
        <Stat
          label='ลูกค้าทั้งหมด'
          value={stats.total}
          hint='รวมร้านที่ยกเลิก / หมดเวลา'
          active={f.status === 'all' && f.repeat === 'all' && f.logo === 'all'}
          onClick={() =>
            setF((p) => ({ ...p, status: 'all', repeat: 'all', logo: 'all' }))
          }
        />
        <Stat
          label='ลูกค้าประจำ'
          value={stats.repeat}
          hint='จองมากกว่า 1 ครั้ง'
          active={f.repeat === 'yes'}
          onClick={() =>
            setF((p) => ({ ...p, status: 'all', repeat: 'yes', logo: 'all' }))
          }
        />
        <Stat
          label='ยังไม่มีโลโก้'
          value={stats.noLogo}
          hint='เฉพาะร้านที่ใช้งานอยู่'
          active={f.logo === 'no'}
          onClick={() =>
            setF((p) => ({ ...p, status: 'active', repeat: 'all', logo: 'no' }))
          }
        />
      </div>

      <div className='flex flex-col gap-2'>
        <div className='relative'>
          <Search className='absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            value={f.q}
            onChange={(e) => set('q', e.target.value)}
            placeholder='ค้นหา ชื่อร้าน ผู้ติดต่อ เบอร์ อีเมล LINE เลขที่การจอง หรือรหัสโต๊ะ'
            className='ps-9 pe-9'
          />
          {f.q && (
            <button
              type='button'
              aria-label='ล้างคำค้นหา'
              className='absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground'
              onClick={() => set('q', '')}
            >
              <X className='size-4' />
            </button>
          )}
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <FilterSelect
            value={f.eventId ?? ALL}
            onChange={(v) => set('eventId', v === ALL ? null : v)}
            options={[
              [ALL, 'ทุกงาน'],
              ...(events.data ?? []).map(
                (e) => [e.id, e.name] as [string, string]
              ),
            ]}
          />
          <FilterSelect
            value={f.category ?? ALL}
            onChange={(v) => set('category', v === ALL ? null : v)}
            options={[
              [ALL, 'ทุกหมวดสินค้า'],
              ...categories.map((c) => [c, c] as [string, string]),
            ]}
          />
          <FilterSelect
            value={f.status}
            onChange={(v) => set('status', v)}
            options={[
              ['active', 'ใช้งานอยู่'],
              ['inactive', 'ยกเลิก / หมดเวลา / ไม่ผ่าน'],
              ['all', 'ทุกสถานะ'],
            ]}
          />
          <FilterSelect
            value={f.power}
            onChange={(v) => set('power', v)}
            options={yesNo('ขอไฟ', 'ไม่ขอไฟ', 'ไฟ: ทั้งหมด')}
          />
          <FilterSelect
            value={f.logo}
            onChange={(v) => set('logo', v)}
            options={yesNo('มีโลโก้', 'ยังไม่มีโลโก้', 'โลโก้: ทั้งหมด')}
          />
          <FilterSelect
            value={f.repeat}
            onChange={(v) => set('repeat', v)}
            options={yesNo('ลูกค้าประจำ', 'จองครั้งเดียว', 'การจอง: ทั้งหมด')}
          />
          {dirty && (
            <Button
              variant='ghost'
              size='sm'
              onClick={() => setF(DEFAULT_FILTERS)}
            >
              <X />
              ล้างตัวกรอง
            </Button>
          )}
          <span className='ms-auto text-sm text-muted-foreground'>
            แสดง {rows.length.toLocaleString('th-TH')} ร้าน
          </span>
        </div>
      </div>

      {customers.isError ? (
        <div className='rounded-lg border p-6 text-center text-sm text-destructive'>
          โหลดข้อมูลลูกค้าไม่สำเร็จ: {customers.error.message}
        </div>
      ) : customers.isLoading ? (
        <div className='space-y-2'>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className='h-14 w-full' />
          ))}
        </div>
      ) : !rows.length ? (
        <div className='rounded-lg border p-10 text-center text-sm text-muted-foreground'>
          {all.length
            ? 'ไม่พบร้านที่ตรงกับการค้นหาหรือตัวกรอง'
            : 'ยังไม่มีลูกค้าในระบบ'}
        </div>
      ) : (
        <>
          {/* phones: cards */}
          <div className='space-y-2 md:hidden'>
            {rows.map((c) => {
              const codes = customerCodes(c, f.eventId)
              return (
                <button
                  key={c.key}
                  type='button'
                  onClick={() => setOpenKey(c.key)}
                  className='flex w-full items-start gap-3 rounded-lg border p-3 text-start transition-colors hover:bg-muted/50'
                >
                  <ShopLogo
                    url={logoUrl(c)}
                    name={c.shopName}
                    className='size-11'
                  />
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-start justify-between gap-2'>
                      <span className='font-semibold break-words'>
                        {c.shopName}
                      </span>
                      <StatusBadge status={latestStatus(c, f.eventId)} />
                    </div>
                    <div className='text-sm text-muted-foreground'>
                      {c.contactName} · {c.phone}
                    </div>
                    <div className='mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground'>
                      {codes.length > 0 && <span>โต๊ะ {codes.join(', ')}</span>}
                      <span>จอง {c.bookings.length} ครั้ง</span>
                      {c.sharedPhoneShops.length > 0 && (
                        <span className='text-amber-600'>เบอร์ซ้ำร้านอื่น</span>
                      )}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* desktop: table */}
          <div className='hidden overflow-hidden rounded-lg border md:block'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='ps-4'>ร้าน</TableHead>
                  <TableHead>ผู้ติดต่อ</TableHead>
                  <TableHead>เบอร์โทร</TableHead>
                  <TableHead>LINE / อีเมล</TableHead>
                  <TableHead>หมวดสินค้า</TableHead>
                  <TableHead>โต๊ะ</TableHead>
                  <TableHead className='text-center'>ไฟ</TableHead>
                  <TableHead className='text-center'>จอง</TableHead>
                  <TableHead>สถานะ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => {
                  const bookings = scoped(c, f.eventId)
                  const active = bookings.filter((b) => isActive(b.status))
                  const power = (active.length ? active : bookings).some(
                    (b) => b.needs_power
                  )
                  return (
                    <TableRow
                      key={c.key}
                      className='cursor-pointer'
                      onClick={() => setOpenKey(c.key)}
                    >
                      <TableCell className='ps-4'>
                        <div className='flex items-center gap-2.5'>
                          <ShopLogo url={logoUrl(c)} name={c.shopName} />
                          <div className='min-w-0'>
                            <div className='max-w-56 truncate font-medium'>
                              {c.shopName}
                            </div>
                            {c.sharedPhoneShops.length > 0 && (
                              <div
                                className='max-w-56 truncate text-xs text-amber-600'
                                title={c.sharedPhoneShops.join(', ')}
                              >
                                เบอร์นี้มีร้านอื่นด้วย
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className='max-w-40 truncate'>
                        {c.contactName}
                      </TableCell>
                      <TableCell className='whitespace-nowrap'>
                        <a
                          href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                          onClick={(e) => e.stopPropagation()}
                          className='inline-flex items-center gap-1 hover:underline'
                        >
                          <Phone className='size-3.5 text-muted-foreground' />
                          {c.phone}
                        </a>
                      </TableCell>
                      <TableCell className='max-w-48'>
                        <div className='truncate'>{c.lineId ?? '-'}</div>
                        {c.email && (
                          <div className='truncate text-xs text-muted-foreground'>
                            {c.email}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className='max-w-40 truncate text-sm'>
                        {c.categories.join(', ') || '-'}
                      </TableCell>
                      <TableCell className='max-w-32 truncate font-mono text-sm'>
                        {customerCodes(c, f.eventId).join(', ') || '-'}
                      </TableCell>
                      <TableCell className='text-center'>
                        {power ? (
                          <Plug
                            className='mx-auto size-4 text-amber-600'
                            aria-label='ขอไฟ'
                          />
                        ) : (
                          <span className='text-muted-foreground'>-</span>
                        )}
                      </TableCell>
                      <TableCell className='text-center tabular-nums'>
                        {c.bookings.length}
                        {isRepeat(c) && (
                          <Badge
                            variant='outline'
                            className='ms-1.5 font-normal'
                          >
                            ประจำ
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={latestStatus(c, f.eventId)} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <CustomerSheet
        customer={open}
        logoUrl={open ? logoUrl(open) : undefined}
        eventName={eventName}
        onOpenChange={(o) => !o && setOpenKey(null)}
      />
    </AdminPage>
  )
}
