import {
  LayoutDashboard,
  AudioWaveform,
  Command,
  GalleryVerticalEnd,
  CalendarRange,
  ReceiptText,
  Store,
  ScanLine,
  ShieldCheck,
  MailCheck,
  Workflow,
  Ticket,
  CalendarDays,
  ChartColumn,
  LayoutGrid,
  ClipboardList,
  Contact,
  QrCode,
} from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: 'Admin',
    email: '',
    avatar: '',
  },
  teams: [
    {
      name: 'MAYUCARD',
      logo: Command,
      plan: 'ระบบจองโต๊ะ',
    },
    {
      name: 'Acme Inc',
      logo: GalleryVerticalEnd,
      plan: 'Enterprise',
    },
    {
      name: 'Acme Corp.',
      logo: AudioWaveform,
      plan: 'Startup',
    },
  ],
  navGroups: [
    {
      title: 'MAYUCARD',
      items: [
        {
          title: 'ภาพรวม',
          url: '/admin',
          icon: LayoutDashboard,
        },
        {
          title: 'งานและผังโต๊ะ',
          url: '/admin/events',
          icon: CalendarRange,
        },
        {
          title: 'จองโต๊ะ',
          url: '/admin/book',
          icon: Ticket,
        },
        {
          title: 'การจองและสลิป',
          url: '/admin/bookings',
          icon: ReceiptText,
        },
        {
          title: 'ลูกค้า',
          url: '/admin/customers',
          icon: Contact,
        },
        {
          title: 'ปฏิทินการจอง',
          url: '/admin/calendar',
          icon: CalendarDays,
        },
        {
          title: 'เช็คอินร้านค้า',
          url: '/admin/checkin',
          icon: QrCode,
        },
        {
          title: 'สรุปร้านค้า',
          url: '/admin/lineup',
          icon: LayoutGrid,
        },
        {
          title: 'แบบประเมิน',
          url: '/admin/surveys',
          icon: ClipboardList,
        },
        {
          title: 'สถิติผู้เข้าชม',
          url: '/admin/visitors',
          icon: ChartColumn,
        },
        {
          title: 'Monitor Slip2Go',
          url: '/admin/slip2go',
          icon: ScanLine,
        },
        {
          title: 'ทดสอบอีเมล',
          url: '/admin/email',
          icon: MailCheck,
        },
        {
          title: 'ผู้ดูแลระบบ',
          url: '/admin/admins',
          icon: ShieldCheck,
        },
        {
          title: 'คู่มือระบบ',
          url: '/admin/flow',
          icon: Workflow,
        },
        {
          title: 'หน้าจองของลูกค้า',
          url: '/',
          icon: Store,
        },
      ],
    },
  ],
}
