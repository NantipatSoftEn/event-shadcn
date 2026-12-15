// Thai text of the customer pages. The source of truth: en.ts and zh-Hant.ts must have every key.
// {name} is filled in by t(). A key ending in _one (English only) is used when n = 1.
export const th = {
  // money
  money: '{n} บาท',
  'unit.baht': 'บาท',
  copyFailed: 'คัดลอกไม่ได้',

  // header
  'header.backOffice': 'หลังบ้าน',
  'header.backOfficeAria': 'ไปหน้าหลังบ้าน',
  'header.language': 'ภาษา',

  // event picker
  'picker.title': 'เลือกงานที่จะจองโต๊ะ',
  'picker.none': 'ตอนนี้ยังไม่มีงานที่เปิดจอง',
  'picker.closed': 'ปิดจองแล้ว',

  // booking page
  'book.notFound.title': 'ไม่พบงานนี้',
  'book.notFound.desc': 'งานอาจยังไม่เปิดให้จอง หรือลิงก์ไม่ถูกต้อง',
  'book.notOpen': 'งานนี้ยังไม่เปิดให้จอง',
  'book.notOpenBanner': 'งานนี้ยังไม่เปิดให้จอง ดูผังได้อย่างเดียว',
  'book.logoAlt': 'โลโก้ {name}',
  'book.kicker.book': 'จองโต๊ะขายการ์ด',
  'book.kicker.view': 'ผังร้านค้า',
  'book.payMore': 'ชำระเพิ่ม / ส่งสลิปการจองเดิม',
  'book.lookupDesc': 'ใช้เลขจองและเบอร์โทรที่กรอกตอนจอง',
  'book.pill.free': 'โต๊ะว่าง',
  'book.pill.held': 'กำลังจอง',
  'book.pill.booked': 'จองแล้ว',
  'book.pill.total': 'ทั้งหมด',
  'book.pill.zones': 'โซน',
  'book.viewHint': 'แตะโลโก้ร้านในผังเพื่อดูชื่อร้าน',
  'book.goBook': 'ไปหน้าจองโต๊ะ',
  'book.pickZone': 'เลือกโซน',
  'book.allZones': 'แสดงทุกโซน',
  'book.plan': 'ผังโต๊ะ',
  'book.bookN': 'จอง {n} โต๊ะ',

  // cart
  'cart.title': 'โต๊ะที่เลือก',
  'cart.clear': 'ล้าง',
  'cart.empty': 'แตะโต๊ะที่ว่างบนผังเพื่อเลือก',
  'cart.emptyMulti': 'เลือกได้หลายโต๊ะ',
  'cart.remove': 'เอา {code} ออก',
  'cart.total': 'รวม',
  'cart.book': 'จองโต๊ะ',
  'cart.note':
    'โอนเงินแล้วแนบสลิปในขั้นตอนถัดไป ระบบจะล็อกโต๊ะให้ทันทีที่ยืนยัน',

  // zone cards
  'zone.soldOut': 'เต็มแล้ว',
  'zone.perTable': '฿{price} / โต๊ะ',
  'zone.leftOf': 'ว่าง จาก {total}',

  // live pill
  'live.realtime': 'เรียลไทม์',
  'live.connecting': 'กำลังเชื่อมต่อ…',
  'live.updated': 'อัปเดตล่าสุด',
  'ago.now': 'เมื่อสักครู่',
  'ago.sec': 'เมื่อ {n} วินาทีที่แล้ว',
  'ago.min': 'เมื่อ {n} นาทีที่แล้ว',
  'ago.hour': 'เมื่อ {n} ชั่วโมงที่แล้ว',

  // countdown
  'cd.defaultLabel': 'ปิดรับจองใน',
  'cd.done': 'หมดเวลาแล้ว',
  'cd.days': 'วัน',
  'cd.hours': 'ชั่วโมง',
  'cd.minutes': 'นาที',
  'cd.seconds': 'วินาที',
  'cd.until': 'ถึง {when}',

  // venue photos
  'venue.title': 'สถานที่จัดงาน',
  'venue.dialogTitle': 'รูปสถานที่จัดงาน',
  'venue.photoOf': 'รูปที่ {i} จาก {n}',
  'venue.photoAlt': 'รูปสถานที่ {i}',
  'venue.prev': 'รูปก่อนหน้า',
  'venue.next': 'รูปถัดไป',

  // floorplan
  'plan.aria': 'ผัง {name}',
  'plan.booked': 'จองแล้ว',
  'plan.held': 'มีคนกำลังจอง',
  'plan.blocked': 'ไม่เปิดจอง',
  'plan.shop': 'ร้านค้า',
  'plan.viewShopAria': '{code} {shop} ดูร้าน',
  'plan.shopTitle': '{code} · {shop} · แตะเพื่อดูร้าน',
  'plan.clearPicked': 'เคลียร์ที่เลือก ({n})',
  'plan.zoomIn': 'ซูมเข้า',
  'plan.zoomOut': 'ซูมออก',
  'plan.fit': 'ดูทั้งผัง',
  'plan.tables': 'โต๊ะ {codes}',
  'plan.saveImage': 'บันทึกรูปผังโต๊ะ',
  'plan.saveFailed': 'บันทึกรูปผังไม่สำเร็จ ลองอีกครั้ง',
  'plan.imageAsOf': 'ข้อมูล ณ {at}',
  'plan.imageSummary': 'ว่าง {free} โต๊ะ · จองแล้ว {booked} โต๊ะ',
  'plan.imageFree': 'ว่าง · {zone}',
  'legend.free': 'ว่าง (สีตามโซน)',
  'legend.mine': 'ที่คุณเลือก',
  'legend.booked': 'จองแล้ว',
  'legend.heldBlocked': 'มีคนกำลังจอง / ไม่เปิดจอง',

  // checkout form
  'co.oneTable': 'โต๊ะ {code}',
  'co.nTables': '{n} โต๊ะ',
  'co.err.shop': 'กรอกชื่อร้านหรือแบรนด์',
  'co.err.name': 'กรอกชื่อผู้ติดต่อ',
  'co.err.phone':
    'เบอร์โทร 10 หลัก เช่น 0812345678 หรือเบอร์ต่างประเทศขึ้นต้นด้วย +',
  'co.err.email': 'กรอกอีเมลให้ถูกต้อง',
  'co.shop': 'ชื่อร้าน / แบรนด์',
  'co.contact': 'ผู้ติดต่อ',
  'co.phone': 'เบอร์โทร',
  'co.email': 'อีเมล',
  'co.line': 'Line ID',
  'co.category': 'ประเภทสินค้า',
  'co.power': 'ต้องใช้ไฟฟ้าในบูท (+{amount} / ร้าน)',
  'co.note': 'หมายเหตุ',
  'co.notePlaceholder': 'เช่น ต้องการโต๊ะติดกับร้านเพื่อน',
  'co.optional': '(ไม่บังคับ)',
  'co.slip': 'สลิปโอนเงิน',
  'co.slipHint': 'ไม่บังคับ · ชำระทีหลังผ่านลิงก์ได้',
  'co.noSlipNote':
    'ยังไม่แนบสลิปก็จองได้ เราจะส่งลิงก์ชำระเงินให้ทางอีเมล โต๊ะจะถูกล็อกไว้จนกว่าผู้จัดจะยืนยันหรือยกเลิก',
  'co.logo': 'โลโก้ร้าน',
  'co.logoHint': 'ไม่บังคับ',
  'co.logoNote':
    'รองรับ JPG / PNG / WebP · ภาพสี่เหลี่ยมจัตุรัส แนะนำ 1000×1000 px (อย่างน้อย {min}×{min} px) · โลโก้จะแสดงบนโต๊ะในผัง',
  'co.cancel': 'ยกเลิก',
  'co.confirm': 'ยืนยันการจอง',

  // bank box
  'bank.transferTo': 'โอนเงินมาที่บัญชี',
  'bank.copy': 'คัดลอก',
  'bank.copiedAccount': 'คัดลอกเลขบัญชีแล้ว',
  'bank.copiedAmount': 'คัดลอกยอดเงินแล้ว',
  'bank.copyAmountAria': 'คัดลอกยอดเงิน',
  'bank.accountName': 'ชื่อบัญชี: {name}',
  'bank.none': 'ผู้จัดยังไม่ได้ใส่เลขบัญชี',
  'bank.tables': 'ค่าโต๊ะ',
  'bank.power': 'ค่าไฟฟ้า',
  'bank.grand': 'ยอดรวมทั้งหมด',
  'bank.payThis': 'ยอดที่จะโอนครั้งนี้',
  'bank.payDue': 'ยอดที่ต้องโอน',

  // file pick + logo check
  'file.types': 'รองรับเฉพาะ JPG, PNG หรือ WebP',
  'file.tooBig': 'ไฟล์ใหญ่เกิน 8MB',
  'file.change': 'แตะเพื่อเปลี่ยน',
  'file.pick': 'เลือกรูป',
  'file.remove': 'ลบ',
  'logo.unreadable': 'เปิดรูปโลโก้ไม่ได้ ลองไฟล์อื่น',
  'logo.small': 'โลโก้เล็กไป ({w}×{h} px) ต้องอย่างน้อย {min}×{min} px',
  'logo.long':
    'สัดส่วนโลโก้ยาวเกินไป ({w}×{h} px) ใช้ภาพสี่เหลี่ยมจัตุรัสหรือใกล้เคียง',

  // pay full / partial
  'pc.full': 'ชำระเต็มจำนวน',
  'pc.partial': 'ชำระไม่เต็มจำนวน',
  'pc.amount': 'ยอดที่จะโอนครั้งนี้ (บาท)',
  'pc.belowMin':
    'ต่ำกว่ายอดขั้นต่ำ: โต๊ะจะล็อกไว้ชั่วคราวเท่านั้น ต้องโอนเพิ่มให้ถึง {min} ก่อนหมดเวลาล็อก',
  'pc.min': 'ชำระขั้นต่ำ {p}%',
  'pc.paid': 'ชำระแล้ว',
  'pc.leftAfter': 'คงเหลือหลังโอนครั้งนี้',
  'pc.left': 'คงเหลือที่ต้องชำระ',
  'pc.due': 'ชำระครบภายใน',
  'pay.err.enter': 'กรอกยอดที่จะโอน',
  'pay.err.over': 'ยอดเกินที่ต้องชำระ (คงเหลือ {amount})',

  // after booking / after a slip
  'pr.linkTitle': 'ลิงก์ชำระเพิ่ม / ดูสถานะการชำระ',
  'pr.copyLink': 'คัดลอกลิงก์',
  'pr.linkCopied': 'คัดลอกลิงก์แล้ว',
  'pr.open': 'เปิด',
  'pr.linkKeep':
    'เก็บลิงก์นี้ไว้ ใช้โอนส่วนที่เหลือและดูประวัติการชำระ (อย่าส่งต่อให้คนอื่น)',
  'pr.confirmed.h': 'ยืนยันการจองแล้ว',
  'pr.confirmed.d': 'ชำระครบแล้ว โต๊ะเป็นของคุณ',
  'pr.cancelled.h': 'การจองถูกยกเลิก',
  'pr.cancelled.d':
    '{msg} ส่งสลิปไม่ผ่านครบ 3 ครั้ง ระบบจึงยกเลิกการจองและปล่อยโต๊ะแล้ว ถ้ายังต้องการโต๊ะ กรุณาจองใหม่',
  'pr.rejected.h': 'สลิปไม่ผ่านการตรวจ',
  'pr.rejected.d': 'ส่งสลิปใหม่ได้เลย ระหว่างนี้โต๊ะยังล็อกไว้ให้คุณ',
  'pr.partial.h': 'ชำระขั้นต่ำแล้ว โต๊ะล็อกไว้ให้คุณ',
  'pr.partial.d': 'ชำระส่วนที่เหลือ {amount} แล้วระบบจะยืนยันการจองให้',
  'pr.partial.dDue':
    'ชำระส่วนที่เหลือ {amount} ภายใน {due} แล้วระบบจะยืนยันการจองให้',
  'pr.belowMin.h': 'ได้รับแล้ว {paid}',
  'pr.belowMin.d':
    'ยังขาดอีก {short} ถึงขั้นต่ำ {min} โอนเพิ่มได้ผ่านลิงก์ด้านล่าง',
  'pr.overpaid.h': 'ได้รับเงินแล้ว รอผู้จัดตรวจ',
  'pr.overpaid.d':
    'ยอดที่โอนเกินยอดที่ต้องชำระ {amount} ผู้จัดจะตรวจและติดต่อคืนส่วนเกิน',
  'pr.unpaid.h': 'จองเรียบร้อย รอชำระเงิน',
  'pr.unpaid.d':
    'โอนเงิน {amount} แล้วแนบสลิปผ่านลิงก์ด้านล่างได้เลย เราส่งลิงก์นี้ไปทางอีเมลของคุณด้วย',
  'pr.unpaid.dDue':
    'โอนเงิน {amount} แล้วแนบสลิปผ่านลิงก์ด้านล่างได้เลย (ชำระครบภายใน {due}) เราส่งลิงก์นี้ไปทางอีเมลของคุณด้วย',
  'pr.sent.h': 'ส่งการจองเรียบร้อย',
  'pr.failed.d':
    'สลิปยังไม่ผ่าน: {msg} ผู้จัดจะตรวจอีกครั้ง ระหว่างนี้โต๊ะยังล็อกไว้ให้คุณ',
  'pr.waiting.d':
    'ผู้จัดจะตรวจสลิปและยืนยันการจองให้ ระหว่างนี้โต๊ะถูกล็อกไว้ให้คุณแล้ว',
  'pr.bookingNo': 'เลขจองของคุณ',
  'pr.total': 'ยอด {total}',
  'pr.paidLeft': 'ชำระแล้ว {paid} · คงเหลือ {left}',
  'pr.attemptsLeft': '{msg} (ส่งได้อีก {n} ครั้ง)',
  'pr.attachNow': 'แนบสลิปตอนนี้',
  'pr.payRestNow': 'ชำระส่วนที่เหลือตอนนี้',
  'pr.closeLater': 'ปิด แล้วชำระทีหลังผ่านลิงก์',
  'pr.done': 'เสร็จสิ้น',

  // slip form
  'sf.needSlip': 'กรุณาแนบรูปสลิป',
  'sf.tooBig': 'รูปใหญ่เกิน 8MB',
  'sf.cancelled': '{msg} ส่งสลิปไม่ผ่านครบ 3 ครั้ง การจองถูกยกเลิกแล้ว',
  'sf.confirmed': 'ชำระครบแล้ว ยืนยันการจองแล้ว',
  'sf.counted': 'ตรวจสลิปผ่าน บันทึกยอดแล้ว',
  'sf.failed': '{msg} ผู้จัดจะตรวจอีกครั้ง',
  'sf.sent': 'ส่งสลิปแล้ว รอผู้จัดตรวจสอบ',
  'sf.rejectedTitle': 'สลิปไม่ผ่านการตรวจ',
  'sf.retryHint': 'เลือกรูปสลิปที่ถูกต้องแล้วส่งใหม่ได้เลย',
  'sf.previewAlt': 'ตัวอย่างสลิป',
  'sf.tapPick': 'แตะเพื่อเลือกรูปสลิป',
  'sf.send': 'ส่งสลิป',

  // slip check results (verify-slip answers in Thai; translated here by matching)
  'slip.autoUnavailable': 'ตรวจสลิปอัตโนมัติไม่ได้ ผู้จัดจะตรวจให้',
  'slip.wrongAccount': 'บัญชีผู้รับในสลิปไม่ใช่บัญชีของงาน',
  'slip.wrongName': 'ชื่อผู้รับในสลิปไม่ใช่บัญชีของงาน',
  'slip.wrongAmount': 'ยอดเงินในสลิปไม่ตรงกับยอดที่ต้องชำระ',
  'slip.amountMismatch':
    'ยอดในสลิป {got} บาท ไม่ตรงกับยอดที่ต้องชำระ {want} บาท',
  'slip.amountUnread': 'อ่านยอดเงินในสลิปไม่ได้',
  'slip.wrongTime': 'วันเวลาโอนในสลิปไม่ตรงเงื่อนไข',
  'slip.beforeBooking': 'สลิปนี้โอนก่อนเวลาที่ทำการจอง',
  'slip.notFound': 'ไม่พบรายการโอนนี้ในระบบธนาคาร (สลิปอาจปลอม)',
  'slip.fake': 'สลิปปลอมหรือไม่ถูกต้อง',
  'slip.used': 'สลิปนี้เคยถูกใช้ไปแล้ว',
  'slip.qr':
    'อ่าน QR บนสลิปไม่ได้ กรุณาส่งรูปสลิปเต็มใบที่ชัด ไม่ครอปหรือแต่งรูป',
  'slip.notImage':
    'ไฟล์นี้ไม่ใช่รูปสลิปที่อ่านได้ กรุณาส่งรูป JPG หรือ PNG ของสลิป',
  'slip.manual':
    'สลิปจริง ยอดตรง แต่ระบบเทียบบัญชีผู้รับไม่ได้ ให้ผู้จัดตรวจเอง',
  'slip.okCounted': 'สลิปถูกต้อง นับยอด {amount} บาท',
  'slip.okAuto': 'สลิปถูกต้อง ยืนยันอัตโนมัติ',
  'slip.okButManual': 'สลิปถูกต้อง แต่ยืนยันอัตโนมัติไม่ได้ ผู้จัดจะยืนยันให้',
  'slip.autoFailed': 'ตรวจสลิปอัตโนมัติไม่สำเร็จ ผู้จัดจะตรวจให้',
  'slip.noPending': 'ไม่มีสลิปที่รอตรวจ',

  // database errors
  'err.taken': 'มีบางโต๊ะเพิ่งถูกจองไป กรุณาเลือกใหม่',
  'err.notOpen': 'งานนี้ยังไม่เปิดให้จอง',
  'err.namePhone': 'กรุณากรอกชื่อและเบอร์โทร',
  'err.notFound': 'ไม่พบเลขจองนี้ หรือเบอร์โทรไม่ตรง',
  'err.holdExpired': 'หมดเวลาชำระเงินแล้ว กรุณาจองใหม่',
  'err.noSlip': 'การจองนี้ส่งสลิปไม่ได้แล้ว',
  'err.slipRequired': 'กรุณาแนบรูปสลิป',

  // booking lookup
  'lk.fill': 'กรอกเลขจองและเบอร์โทร',
  'lk.tooMany': 'ลองผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่',
  'lk.failed': 'ค้นหาไม่ได้ในตอนนี้ ลองใหม่อีกครั้ง',
  'lk.no': 'เลขจอง',
  'lk.tel': 'เบอร์โทรที่ใช้จอง',
  'lk.submit': 'ค้นหาการจอง',

  // pay page
  'pay.notFound.title': 'ไม่พบการจอง',
  'pay.notFound.desc':
    'ลิงก์ไม่ถูกต้อง ค้นหาด้วยเลขจองและเบอร์โทรที่ใช้จองแทนได้',
  'pay.lookupTitle': 'ชำระเพิ่ม / ดูสถานะการจอง',
  'pay.h.refund': 'คืนเงิน',
  'pay.h.cash': 'รับชำระ (เงินสด / อื่นๆ)',
  'pay.h.slip': 'รับชำระ (สลิป)',
  'pay.h.slipPending': 'สลิปรอตรวจ',
  'pay.h.slipRejected': 'สลิปไม่ผ่าน',
  'pay.overdue': 'เกินกำหนดชำระ',
  'pay.full': 'ราคาเต็ม',
  'pay.discount': 'ส่วนลด',
  'pay.discountFree': 'ส่วนลด (ฟรี)',
  'pay.total': 'ยอดรวมที่ต้องชำระ',
  'pay.paid': 'ชำระแล้ว',
  'pay.left': 'คงเหลือ',
  'pay.min': 'ขั้นต่ำ {p}% เพื่อล็อกโต๊ะ',
  'pay.minShort': '{min} (ยังขาด {short})',
  'pay.overpaid': 'ชำระเกิน {amount} ผู้จัดจะติดต่อคืนส่วนเกิน',
  'pay.pendingSlip': 'มีสลิปรอผู้จัดตรวจ ยอดจะอัปเดตเมื่อตรวจเสร็จ',
  'pay.confirmed': 'ชำระครบแล้ว การจองได้รับการยืนยัน',
  'pay.payMore': 'โอนเงินเพิ่ม',
  'pay.history': 'ประวัติการชำระ',
  'pay.noHistory': 'ยังไม่มีรายการ',

  // booking status, as customers see it
  'status.pending_payment': 'รอชำระเงิน',
  'status.awaiting_review': 'รอตรวจสลิป',
  'status.partially_paid': 'ชำระบางส่วน',
  'status.confirmed': 'ยืนยันแล้ว',
  'status.rejected': 'สลิปไม่ผ่าน',
  'status.cancelled': 'ยกเลิก',
  'status.expired': 'หมดเวลา',

  // optional customer sign-in (hidden for now)
  'acct.signIn': 'เข้าสู่ระบบ',
  'acct.signInFailed': 'เข้าสู่ระบบไม่สำเร็จ',
  'acct.signedOut': 'ออกจากระบบแล้ว',
  'acct.mine': 'บัญชีของฉัน',
  'acct.signOut': 'ออกจากระบบ',
} as const

export type MessageKey = keyof typeof th
