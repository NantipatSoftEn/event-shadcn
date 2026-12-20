// Ready-made surveys to start from (Army 2026-12-21). Fresh ids every time, then the admin
// edits it like any survey.
import { newId, type Question, type SurveyDefinition } from './schema'

const choices = (...labels: string[]) =>
  labels.map((label) => ({ id: newId('o'), label }))

/** "ร้านค้างานการ์ด": short and to the point, one page, about 2 minutes. */
export function cardVendorTemplate(): SurveyDefinition {
  const questions: Question[] = [
    {
      id: newId('q'),
      type: 'scale',
      title: 'ถ้ามีงานครั้งหน้า คุณจะกลับมาออกบูธอีกไหม',
      required: true,
      scale_min: 0,
      scale_max: 10,
      label_min: 'ไม่น่าเลย',
      label_max: 'แน่นอน',
    },
    {
      id: newId('q'),
      type: 'stars',
      title: 'ความพึงพอใจต่องานโดยรวม',
      required: true,
      scale_max: 5,
    },
    {
      id: newId('q'),
      type: 'grid',
      title: 'ให้คะแนนแต่ละด้าน',
      required: true,
      scale_max: 5,
      label_min: 'ควรปรับปรุง',
      label_max: 'ดีมาก',
      rows: [
        'ทำเลและผังบูธ',
        'ระบบจองและชำระเงิน',
        'การดูแลของทีมงาน',
        'จำนวนและคุณภาพผู้เข้างาน',
        'Trade Night',
        'ความคุ้มค่าของค่าบูธ',
      ].map((label) => ({ id: newId('r'), label })),
    },
    {
      id: newId('q'),
      type: 'single',
      title: 'ยอดขายเทียบกับที่คาดไว้',
      required: true,
      options: choices(
        'ต่ำกว่ามาก',
        'ต่ำกว่า',
        'ตามที่คาด',
        'สูงกว่า',
        'สูงกว่ามาก'
      ),
    },
    {
      id: newId('q'),
      type: 'single',
      title: 'ราคาบูธ',
      required: false,
      options: choices('ถูก', 'เหมาะสม', 'แพงไป'),
    },
    {
      id: newId('q'),
      type: 'short',
      title: 'สิ่งที่ชอบที่สุดในงานนี้',
      required: false,
    },
    {
      id: newId('q'),
      type: 'long',
      title: 'ถ้าปรับได้ 1 อย่างให้งานหน้าดีขึ้น อยากให้ปรับอะไร',
      required: false,
    },
  ]
  return { sections: [{ id: newId('s'), title: '', questions }] }
}

export const SURVEY_TEMPLATES = {
  blank: {
    label: 'แบบว่าง',
    desc: 'เริ่มจากคำถามเดียว (ความพึงพอใจโดยรวม)',
  },
  card_vendor: {
    label: 'ร้านค้างานการ์ด',
    desc: '7 ข้อ หน้าเดียว ตอบราว 2 นาที: กลับมาอีกไหม (0–10), พอใจโดยรวม, คะแนนแต่ละด้าน, ยอดขาย, ราคาบูธ, สิ่งที่ชอบ, สิ่งที่อยากให้ปรับ',
  },
} as const

export type SurveyTemplateId = keyof typeof SURVEY_TEMPLATES
