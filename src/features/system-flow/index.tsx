import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { AdminPage } from '@/features/events/components/admin-page'
import {
  architectureSvg,
  bookingStatusSvg,
  customerSvg,
  slipCheckSvg,
  tableStatusSvg,
} from './diagrams'
import './flow.css'

const sections = [
  { id: 'map', title: 'ภาพรวมระบบ' },
  { id: 'customer', title: 'เส้นทางลูกค้า' },
  { id: 'status', title: 'สถานะการจอง' },
  { id: 'slip', title: 'การตรวจสลิป' },
  { id: 'tables', title: 'สถานะโต๊ะ' },
  { id: 'email', title: 'อีเมล' },
  { id: 'admin', title: 'หลังบ้าน' },
  { id: 'notes', title: 'ข้อควรรู้' },
]

const specialCases = [
  ['โอนเกินยอด', 'ส่งเข้ารอตรวจให้แอดมินดู ไม่ยืนยันเอง'],
  [
    'เปลี่ยนโต๊ะแล้วยอดลดลง',
    'ขึ้นธง "จ่ายเกิน ต้องคืน X บาท" ให้แอดมินคืนเงิน',
  ],
  [
    'การจองฟรีแล้วย้ายโต๊ะ',
    'ยังเป็น 0 บาท ส่วนลดแบบบาทยังลดเท่าเดิมจากยอดใหม่',
  ],
  [
    'สถานะ "หมดเวลา"',
    'มีเฉพาะการจองเก่าก่อนเลิกใช้ตัวจับเวลา การจองใหม่ไม่หมดเวลาแล้ว',
  ],
]

const emails = [
  [
    'ได้รับการจองแล้ว รอชำระเงิน',
    'จองโดยไม่แนบสลิป',
    'เลขจอง ยอดที่ต้องจ่าย ลิงก์ "ชำระเพิ่ม"',
  ],
  [
    'ได้รับชำระบางส่วน',
    'ทุกครั้งที่มีเงินนับเข้าแต่ยังไม่ครบ',
    'ยอดที่ได้รับ ยอดคงเหลือ กำหนดจ่ายครบ ลิงก์ชำระเพิ่ม',
  ],
  [
    'ยืนยันการจอง',
    'สถานะเป็น "ยืนยันแล้ว" (สลิปผ่าน, แอดมินอนุมัติ, ฟรี)',
    'เลขจอง งาน วันที่ สถานที่ โต๊ะ โซน ราคา ค่าไฟ ยอดรวม ช่องทางติดต่อ',
  ],
  [
    'ส่งอีกครั้ง / ทดสอบ',
    'แอดมินกดเองในหลังบ้าน',
    'ทดสอบจะมีคำว่า [ทดสอบ] และไม่บันทึกว่าการจองส่งแล้ว',
  ],
]

const adminPages = [
  [
    'งานและผังโต๊ะ',
    'สร้างงาน วาดผังโต๊ะและโซน ตั้งราคา ค่าไฟต่อร้าน บัญชีรับเงิน % ขั้นต่ำทยอยโอน วันกำหนดจ่ายครบ อีเมล reply-to และ Line OA',
  ],
  [
    'การจองและสลิป',
    'ดูการจองทั้งหมด กรอง "ยังไม่ชำระ" ดูป้าย "ค้าง X วัน" และ "เกินกำหนด" อนุมัติ/ปฏิเสธสลิป อัปสลิปแทนลูกค้า บันทึกเงินสด/คืนเงิน ให้ส่วนลดหรือฟรี ย้ายโต๊ะ ยกเลิก ส่งอีเมลอีกครั้ง',
  ],
  [
    'Monitor Slip2Go',
    'ดูโควตา Slip2Go (เตือนเมื่อเหลือต่ำกว่า 50) ทดสอบตรวจสลิปโดยไม่บันทึก ดูผลตรวจล่าสุด',
  ],
  [
    'ทดสอบอีเมล',
    'สถานะโดเมนใน Resend พรีวิวอีเมลของการจองจริง ส่งทดสอบ ดู 20 ฉบับล่าสุด',
  ],
  [
    'ผู้ดูแลระบบ',
    'เพิ่ม/ลบอีเมลแอดมิน ทุกคนสิทธิ์เท่ากัน ลบตัวเองหรือแอดมินคนสุดท้ายไม่ได้',
  ],
]

function Diagram({ svg }: { svg: string }) {
  // static markup from ./diagrams, not user data
  return <div className='diagram' dangerouslySetInnerHTML={{ __html: svg }} />
}

function Section({
  id,
  title,
  desc,
  children,
}: {
  id: string
  title: string
  desc?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card id={id} className='scroll-mt-20'>
      <CardHeader>
        <CardTitle className='text-xl'>{title}</CardTitle>
        {desc && (
          <CardDescription className='text-base'>{desc}</CardDescription>
        )}
      </CardHeader>
      <CardContent className='space-y-4'>{children}</CardContent>
    </Card>
  )
}

function Caption({ children }: { children: React.ReactNode }) {
  return <p className='max-w-3xl text-sm text-muted-foreground'>{children}</p>
}

function SimpleTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className='overflow-x-auto rounded-md border'>
      <Table>
        <TableHeader>
          <TableRow>
            {head.map((h) => (
              <TableHead key={h}>{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r[0]}>
              {r.map((c, i) => (
                <TableCell
                  key={i}
                  className={
                    i === 0
                      ? 'align-top font-medium whitespace-nowrap'
                      : 'align-top whitespace-normal'
                  }
                >
                  {c}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function SystemFlow() {
  return (
    <AdminPage
      title='คู่มือระบบ'
      desc='ระบบจองโต๊ะ MAYUCARD ทำงานอย่างไร ตั้งแต่ลูกค้าจองจนได้อีเมลยืนยัน'
    >
      <div className='system-flow space-y-6'>
        <p className='max-w-3xl leading-relaxed'>
          ลูกค้าเลือกโต๊ะบนผัง จองได้ทันทีโดยไม่ต้องแนบสลิป
          โต๊ะถูกล็อกไว้จนกว่าจะจ่ายครบหรือแอดมินยกเลิก
          สลิปทุกใบถูกตรวจอัตโนมัติด้วย Slip2Go
          แล้วสถานะการจองเดินตามยอดเงินที่ได้รับจริง อีเมลถูกส่งผ่าน Resend
          ทุกครั้งที่สถานะสำคัญเปลี่ยน
        </p>

        <nav aria-label='หัวข้อ' className='flex flex-wrap gap-2'>
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className='rounded-md border px-3 py-1.5 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
            >
              {s.title}
            </a>
          ))}
        </nav>

        <Section
          id='map'
          title='ภาพรวมระบบ: ใครคุยกับอะไร'
          desc='หน้าเว็บคุยกับ Supabase ผ่านฟังก์ชันในฐานข้อมูล ส่วนงานที่ต้องใช้รหัสลับ เช่น เรียก Slip2Go หรือ Resend อยู่ใน Edge Function ฝั่งเซิร์ฟเวอร์'
        >
          <Diagram svg={architectureSvg} />
          <Caption>
            ลูกค้าไม่ต้องล็อกอิน ส่วนแอดมินต้องล็อกอิน Google
            ด้วยอีเมลที่อยู่ในรายชื่อผู้ดูแลระบบ
          </Caption>
        </Section>

        <Section id='customer' title='เส้นทางลูกค้า: จองจนได้อีเมลยืนยัน'>
          <Diagram svg={customerSvg} />
          <Caption>
            เส้นแดงคือการจองครั้งแรก
            เส้นน้ำเงินคือการกลับมาจ่ายเพิ่มสำหรับงานที่เปิดให้ทยอยโอน
            ลูกค้ากลับมาได้ด้วยลิงก์ในอีเมล หรือค้นด้วยเลขจอง + เบอร์โทร
          </Caption>
          <div className='rounded-lg bg-muted p-4'>
            <p className='text-sm text-muted-foreground'>
              ราคาที่ลูกค้าต้องจ่าย
            </p>
            <p className='text-lg font-semibold'>
              ราคาโต๊ะรวม (ราคาโซน หรือราคาเฉพาะโต๊ะ) + ค่าไฟ 1 ครั้งต่อร้าน −
              ส่วนลดที่แอดมินให้
            </p>
          </div>
          <Caption>
            ค่าไฟคิดต่อร้าน ไม่ใช่ต่อโต๊ะ (การจองเก่าก่อน 5 ธ.ค.
            ยังเป็นแบบต่อโต๊ะ) ถ้างานตั้งขั้นต่ำการทยอยโอนไว้ เช่น 50%
            ลูกค้าจะเห็นยอดขั้นต่ำชัดเจนตอนแนบสลิป
          </Caption>
        </Section>

        <Section
          id='status'
          title='สถานะการจองเดินตามเงินที่ได้รับ'
          desc='ทุกครั้งที่มีเงินเข้า (สลิปผ่าน, บันทึกเงินสด, คืนเงิน, ให้ส่วนลด) ระบบรวมยอดแล้วตัดสินสถานะใหม่ ไม่มีการหมดเวลาอัตโนมัติ การจองที่ยังไม่จ่ายจะถือโต๊ะไว้จนแอดมินยกเลิกเอง'
        >
          <Diagram svg={bookingStatusSvg} />
          <Caption>
            เส้นทึบคือระบบทำเอง เส้นประคือแอดมินทำ เมื่อจ่ายถึงขั้นต่ำแล้ว
            การจองจะไม่ตกกลับไปต่ำกว่า "จ่ายบางส่วน" อีก
            ถ้าย้ายการจองที่ยืนยันแล้วไปโต๊ะที่แพงขึ้น
            จะกลับเป็นจ่ายบางส่วนจนจ่ายส่วนต่างครบ
          </Caption>
          <SimpleTable head={['กรณีพิเศษ', 'ระบบทำอะไร']} rows={specialCases} />
        </Section>

        <Section id='slip' title='การตรวจสลิปด้วย Slip2Go'>
          <Diagram svg={slipCheckSvg} />
          <Caption>
            สลิปของลูกค้าที่ไม่ผ่านจะถูกปฏิเสธอัตโนมัติ
            ลูกค้าส่งใหม่ได้ไม่จำกัดเวลา แต่ถ้ายังไม่มีเงินเข้าเลยและไม่ผ่านครบ
            3 ครั้ง การจองจะถูกยกเลิกและคืนโต๊ะ
            สลิปที่แอดมินอัปเองไม่ถูกปฏิเสธอัตโนมัติ
            แอดมินเลือกเองว่าจะนับหรือทิ้ง
          </Caption>
          <p className='max-w-3xl'>
            งานที่ไม่เปิดทยอยโอน ยอดในสลิปต้องตรงกับยอดค้างพอดี
            งานที่เปิดทยอยโอน สลิปจริงทุกใบนับตามยอดที่ Slip2Go อ่านได้
            แล้วสถานะเดินตามยอดสะสม
          </p>
        </Section>

        <Section id='tables' title='สถานะโต๊ะบนผัง'>
          <Diagram svg={tableStatusSvg} />
          <Caption>
            โต๊ะถูกถือไว้ตลอดตั้งแต่จองจนยืนยัน ไม่มีเวลาหมดอายุ
            จะกลับเป็นว่างก็ต่อเมื่อการจองถูกยกเลิก
            หรือแอดมินย้ายการจองไปโต๊ะอื่น
          </Caption>
        </Section>

        <Section
          id='email'
          title='อีเมลที่ระบบส่ง'
          desc='ภาษาไทยทั้งหมด ส่งจาก booking@event.impiko.com ผ่าน Resend บันทึกผลส่ง/ล้มเหลวไว้ในการจองแต่ละรายการ ไม่ส่งซ้ำอัตโนมัติ'
        >
          <SimpleTable
            head={['อีเมล', 'ส่งเมื่อ', 'มีอะไรในอีเมล']}
            rows={emails}
          />
        </Section>

        <Section id='admin' title='หลังบ้าน: แต่ละเมนูใช้ทำอะไร'>
          <SimpleTable head={['เมนู', 'ใช้ทำอะไร']} rows={adminPages} />
          <Caption>
            รายการเงินลบไม่ได้ ถ้าบันทึกผิดให้กด "ยกเลิกรายการ"
            ระบบจะเพิ่มรายการกลับรายการแทน และเก็บว่าแอดมินคนไหนทำเมื่อไร
          </Caption>
        </Section>

        <Section id='notes' title='ข้อควรรู้'>
          <ul className='max-w-3xl list-disc space-y-2 ps-5'>
            <li>
              ไม่มีตัวจับเวลาถือโต๊ะ แอดมินต้องคอยยกเลิกการจองที่ค้างจ่ายเอง
              โดยดูจากตัวกรอง "ยังไม่ชำระ" ในหน้าการจองและสลิป
            </li>
            <li>
              ก่อนรับลูกค้าจริง ต้องปิดโหมดทดสอบ (ข้ามการตรวจสลิป
              และส่งอีเมลไปที่อยู่ทดสอบ) ถ้าเปิดอยู่ หน้า Monitor Slip2Go
              และทดสอบอีเมลจะมีแถบสีแดงเตือน
            </li>
            <li>
              ลูกค้าที่ทำลิงก์หาย ใช้หน้า /pay
              ค้นด้วยเลขจองและเบอร์โทรเพื่อจ่ายเพิ่มได้
            </li>
          </ul>
        </Section>
      </div>
    </AdminPage>
  )
}
