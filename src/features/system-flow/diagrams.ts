// Hand-drawn diagrams for the system flow page (static, trusted markup).
// Styled by ./flow.css under .system-flow.

export const architectureSvg = `<svg viewBox="0 0 1000 500" role="img" aria-label="แผนผังระบบ: ลูกค้าและแอดมินคุยกับ Supabase, Edge Function เรียก Slip2Go และ Resend">
<defs><marker id="a1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="currentColor"/></marker></defs>

<rect x="20" y="80" width="170" height="110" rx="12" class="bx" style="stroke:var(--red);stroke-width:3"/>
<text x="105" y="112" text-anchor="middle" class="t">ลูกค้า</text>
<text x="105" y="136" text-anchor="middle" class="s">/ หน้าจอง + ผังโต๊ะ</text>
<text x="105" y="156" text-anchor="middle" class="s">/pay ชำระเพิ่ม</text>
<text x="105" y="176" text-anchor="middle" class="s">ไม่ต้องล็อกอิน</text>
<rect x="20" y="280" width="170" height="110" rx="12" class="bx" style="stroke:var(--amber);stroke-width:3"/>
<text x="105" y="312" text-anchor="middle" class="t">แอดมิน</text>
<text x="105" y="336" text-anchor="middle" class="s">/admin หลังบ้าน</text>
<text x="105" y="356" text-anchor="middle" class="s">ล็อกอิน Google</text>
<text x="105" y="376" text-anchor="middle" class="s">อีเมลต้องอยู่ในรายชื่อ</text>

<rect x="260" y="60" width="260" height="400" rx="14" class="fr"/>
<text x="390" y="84" text-anchor="middle" class="t">Supabase</text>
<rect x="280" y="100" width="220" height="150" rx="10" class="bx"/>
<text x="390" y="126" text-anchor="middle" class="t">ฐานข้อมูล + RPC</text>
<text x="390" y="152" text-anchor="middle" class="m">create_booking</text>
<text x="390" y="172" text-anchor="middle" class="m">submit_payment_slip</text>
<text x="390" y="192" text-anchor="middle" class="m">admin_* · set_booking_discount</text>
<text x="390" y="212" text-anchor="middle" class="m">change_booking_tables</text>
<text x="390" y="234" text-anchor="middle" class="s">สถานะคำนวณจากยอดเงิน</text>
<rect x="280" y="270" width="220" height="70" rx="10" class="bx"/>
<text x="390" y="298" text-anchor="middle" class="t">Storage</text>
<text x="390" y="320" text-anchor="middle" class="s">รูปสลิป · โลโก้ร้าน</text>
<rect x="280" y="360" width="220" height="80" rx="10" class="bx"/>
<text x="390" y="388" text-anchor="middle" class="t">Trigger + pg_net</text>
<text x="390" y="410" text-anchor="middle" class="s">สถานะเปลี่ยน → สั่งส่งอีเมล</text>

<g>
<rect x="600" y="80" width="200" height="60" rx="10" class="bx" style="stroke:var(--blue);stroke-width:2.5"/><text x="700" y="106" text-anchor="middle" class="t">verify-slip</text><text x="700" y="126" text-anchor="middle" class="s">ตรวจสลิป อนุมัติ/ปฏิเสธ</text>
<rect x="600" y="170" width="200" height="60" rx="10" class="bx"/><text x="700" y="196" text-anchor="middle" class="t">booking-lookup</text><text x="700" y="216" text-anchor="middle" class="s">ค้นการจอง เลขจอง+เบอร์</text>
<rect x="600" y="260" width="200" height="60" rx="10" class="bx" style="stroke:var(--amber);stroke-width:2.5"/><text x="700" y="286" text-anchor="middle" class="t">slip2go-admin</text><text x="700" y="306" text-anchor="middle" class="s">มอนิเตอร์โควตา/ทดสอบ</text>
<rect x="600" y="370" width="200" height="60" rx="10" class="bx" style="stroke:var(--green);stroke-width:2.5"/><text x="700" y="396" text-anchor="middle" class="t">send-booking-email</text><text x="700" y="416" text-anchor="middle" class="s">สร้างอีเมลภาษาไทย</text>
<text x="700" y="455" text-anchor="middle" class="s">Edge Functions</text>
</g>

<rect x="860" y="80" width="125" height="60" rx="10" class="bx"/><text x="922" y="106" text-anchor="middle" class="t">Slip2Go</text><text x="922" y="126" text-anchor="middle" class="s">อ่าน QR สลิป</text>
<rect x="860" y="370" width="125" height="60" rx="10" class="bx"/><text x="922" y="396" text-anchor="middle" class="t">Resend</text><text x="922" y="416" text-anchor="middle" class="s">ส่งถึงลูกค้า</text>

<path class="ln" d="M190,135H280" marker-end="url(#a1)"/><text x="235" y="128" text-anchor="middle" class="lbl">จอง</text>
<path class="ln" d="M190,175H218V300H280" marker-end="url(#a1)"/><text x="212" y="245" class="lbl" transform="rotate(-90 212 245)" text-anchor="middle">อัปสลิป</text>
<path class="ln" d="M105,80V36H700V80" marker-end="url(#a1)"/><text x="420" y="30" text-anchor="middle" class="lbl">ขอให้ตรวจสลิป</text>
<path class="ln" d="M190,320H246V215H280" marker-end="url(#a1)"/><text x="219" y="314" text-anchor="middle" class="lbl">จัดการ</text>
<path class="ln" d="M105,390V478H580V290H600" marker-end="url(#a1)"/><text x="340" y="472" text-anchor="middle" class="lbl">ดูสถานะ Slip2Go</text>
<path class="ln" d="M800,110H860" marker-start="url(#a1)" marker-end="url(#a1)"/>
<path class="ln" d="M600,120H500" marker-end="url(#a1)"/><text x="550" y="114" text-anchor="middle" class="lbl">บันทึกผล</text>
<path class="ln" d="M600,200H500" marker-end="url(#a1)"/><text x="550" y="194" text-anchor="middle" class="lbl">pay_lookup</text>
<path class="ln" d="M500,400H600" marker-end="url(#a1)"/><text x="550" y="394" text-anchor="middle" class="lbl">เรียก</text>
<path class="ln" d="M800,400H860" marker-end="url(#a1)"/>
<path class="ln" d="M800,290H922V140" marker-end="url(#a1)"/>
</svg>`

export const customerSvg = `<svg viewBox="0 0 1000 270" role="img" aria-label="เส้นทางลูกค้า 6 สถานี จากเลือกงานถึงอีเมล และเส้นชำระเพิ่มสำหรับงวดถัดไป">
<path d="M60,80H940" fill="none" stroke="var(--red)" stroke-width="10" stroke-linecap="round"/>
<path d="M764,80V200H940" fill="none" stroke="var(--blue)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
<g fill="var(--background)" stroke="currentColor" stroke-width="4">
<circle cx="60" cy="80" r="13"/><circle cx="236" cy="80" r="13"/><circle cx="412" cy="80" r="13"/><circle cx="588" cy="80" r="13"/><circle cx="764" cy="80" r="13"/><circle cx="940" cy="80" r="13" style="stroke:var(--green)"/>
<circle cx="852" cy="200" r="11"/><circle cx="940" cy="200" r="13" style="stroke:var(--green)"/>
</g>
<g text-anchor="middle">
<text x="60" y="40" class="t">เลือกงาน</text><text x="60" y="118" class="s">งานเดียวที่เปิด</text><text x="60" y="136" class="s">เปิดให้อัตโนมัติ</text>
<text x="236" y="40" class="t">เลือกโต๊ะบนผัง</text><text x="236" y="118" class="s">เลือกหลายโต๊ะได้</text><text x="236" y="136" class="s">ราคาตามโซน</text>
<text x="412" y="40" class="t">กรอกข้อมูลร้าน</text><text x="412" y="118" class="s">ชื่อ เบอร์ อีเมล</text><text x="412" y="136" class="s">หมวดสินค้า โลโก้ ไฟ</text>
<text x="588" y="40" class="t">แนบสลิป (ไม่บังคับ)</text><text x="588" y="118" class="s">แนบ → รอตรวจ</text><text x="588" y="136" class="s">ไม่แนบ → รอชำระ</text>
<text x="764" y="40" class="t">หน้าจองสำเร็จ</text><text x="752" y="118" class="s" text-anchor="end">เลขจอง +</text><text x="752" y="136" class="s" text-anchor="end">ลิงก์ "ชำระเพิ่ม"</text>
<text x="940" y="40" class="t">อีเมลยืนยัน</text><text x="912" y="118" class="s" text-anchor="middle">เมื่อจ่ายครบ</text>
<text x="752" y="196" class="s" text-anchor="end">/pay/&lt;ลิงก์ลับ&gt; หรือ</text><text x="752" y="214" class="s" text-anchor="end">/pay ค้นด้วยเลขจอง+เบอร์</text>
<text x="852" y="236" class="s">ส่งสลิปงวดถัดไป</text>
<text x="940" y="236" class="t">ครบยอด</text>
</g>
</svg>`

export const bookingStatusSvg = `<svg viewBox="0 0 1000 370" role="img" aria-label="แผนภาพสถานะการจอง: รอชำระ, รอตรวจสลิป, จ่ายบางส่วน, ยืนยันแล้ว, ยกเลิก">
<defs><marker id="a2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="currentColor"/></marker></defs>
<rect x="40" y="150" width="170" height="60" rx="30" class="bx" style="stroke:var(--red);stroke-width:3"/><text x="125" y="176" text-anchor="middle" class="t">รอชำระ</text><text x="125" y="196" text-anchor="middle" class="m">pending_payment</text>
<rect x="300" y="150" width="170" height="60" rx="30" class="bx" style="stroke:var(--blue);stroke-width:3"/><text x="385" y="176" text-anchor="middle" class="t">รอตรวจสลิป</text><text x="385" y="196" text-anchor="middle" class="m">awaiting_review</text>
<rect x="580" y="70" width="170" height="60" rx="30" class="bx" style="stroke:var(--amber);stroke-width:3"/><text x="665" y="96" text-anchor="middle" class="t">จ่ายบางส่วน</text><text x="665" y="116" text-anchor="middle" class="m">partially_paid</text>
<rect x="800" y="150" width="170" height="60" rx="30" class="bx" style="stroke:var(--green);stroke-width:4"/><text x="885" y="176" text-anchor="middle" class="t">ยืนยันแล้ว</text><text x="885" y="196" text-anchor="middle" class="m">confirmed</text>
<rect x="300" y="290" width="170" height="60" rx="30" class="bx"/><text x="385" y="316" text-anchor="middle" class="t">ยกเลิก</text><text x="385" y="336" text-anchor="middle" class="m">cancelled</text>
<path class="ln" d="M210,168H300" marker-end="url(#a2)"/><text x="255" y="160" text-anchor="middle" class="lbl">ส่งสลิป</text>
<path class="ln" d="M300,194H210" marker-end="url(#a2)"/><text x="255" y="212" text-anchor="middle" class="lbl">ไม่ผ่าน</text>
<path class="ln" d="M462,165L585,118" marker-end="url(#a2)"/><text x="535" y="160" class="lbl" text-anchor="middle">ผ่าน ≥ ขั้นต่ำ</text>
<path class="ln" d="M580,88Q420,70 395,150" marker-end="url(#a2)"/><text x="470" y="78" class="lbl" text-anchor="middle">ส่งงวดถัดไป</text>
<path class="ln" d="M470,186H800" marker-end="url(#a2)"/><text x="635" y="180" text-anchor="middle" class="lbl">ผ่าน ครบยอด</text>
<path class="ln" d="M740,122L820,152" marker-end="url(#a2)"/><text x="808" y="128" class="lbl">ครบยอด</text>
<path class="ln" d="M125,150V30H885V150" stroke-dasharray="6 5" marker-end="url(#a2)"/><text x="505" y="24" text-anchor="middle" class="lbl">แอดมินให้ส่วนลด/ฟรีจนยอดค้างเป็น 0 หรือบันทึกเงินสดครบ</text>
<path class="ln" d="M385,210V290" marker-end="url(#a2)"/><text x="395" y="250" class="lbl">ไม่ผ่านครั้งที่ 3 (ยังไม่มีเงิน)</text>
<path class="ln" d="M125,210V320H300" stroke-dasharray="6 5" marker-end="url(#a2)"/><text x="135" y="312" class="lbl">แอดมินยกเลิก</text>
</svg>`

export const slipCheckSvg = `<svg viewBox="0 0 1000 300" role="img" aria-label="ขั้นตอนตรวจสลิป: สลิปเข้า, verify-slip, Slip2Go, ตรวจเงื่อนไข แล้วแยกเป็นผ่าน ไม่ผ่าน หรือไม่ชัด">
<defs><marker id="a3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="currentColor"/></marker></defs>
<rect x="20" y="110" width="150" height="80" rx="10" class="bx"/><text x="95" y="140" text-anchor="middle" class="t">สลิปเข้า</text><text x="95" y="162" text-anchor="middle" class="s">จากลูกค้า หรือ</text><text x="95" y="178" text-anchor="middle" class="s">แอดมินอัปให้</text>
<rect x="210" y="110" width="150" height="80" rx="10" class="bx" style="stroke:var(--blue);stroke-width:2.5"/><text x="285" y="145" text-anchor="middle" class="t">verify-slip</text><text x="285" y="167" text-anchor="middle" class="s">Edge Function</text>
<rect x="400" y="110" width="150" height="80" rx="10" class="bx"/><text x="475" y="145" text-anchor="middle" class="t">Slip2Go</text><text x="475" y="167" text-anchor="middle" class="s">อ่าน QR ยืนยันของจริง</text>
<rect x="590" y="90" width="170" height="120" rx="10" class="bx"/><text x="675" y="116" text-anchor="middle" class="t">ระบบเราตรวจต่อ</text><text x="675" y="140" text-anchor="middle" class="s">ยอดเงิน</text><text x="675" y="158" text-anchor="middle" class="s">บัญชีผู้รับตรงงาน</text><text x="675" y="176" text-anchor="middle" class="s">เวลาโอน</text><text x="675" y="194" text-anchor="middle" class="s">สลิปเคยใช้หรือยัง</text>
<path class="ln" d="M170,150H210" marker-end="url(#a3)"/><path class="ln" d="M360,150H400" marker-end="url(#a3)"/><path class="ln" d="M550,150H590" marker-end="url(#a3)"/>
<rect x="810" y="14" width="180" height="80" rx="10" class="bx" style="stroke:var(--green);stroke-width:3"/><text x="900" y="40" text-anchor="middle" class="t">ผ่าน</text><text x="900" y="62" text-anchor="middle" class="s">ลงสมุดเงินทันที</text><text x="900" y="80" text-anchor="middle" class="s">คำนวณสถานะใหม่</text>
<rect x="810" y="110" width="180" height="80" rx="10" class="bx" style="stroke:var(--red);stroke-width:3"/><text x="900" y="136" text-anchor="middle" class="t">ไม่ผ่านชัดเจน</text><text x="900" y="158" text-anchor="middle" class="s">ลูกค้า: ปฏิเสธ ส่งใหม่ได้</text><text x="900" y="176" text-anchor="middle" class="s">แอดมินอัป: เตือนสีแดง</text>
<rect x="810" y="206" width="180" height="80" rx="10" class="bx" style="stroke:var(--amber);stroke-width:3"/><text x="900" y="232" text-anchor="middle" class="t">ไม่ชัด / API ล่ม</text><text x="900" y="254" text-anchor="middle" class="s">รอแอดมินตัดสิน</text><text x="900" y="272" text-anchor="middle" class="s">ปุ่ม "ตรวจอีกครั้ง"</text>
<path class="ln" d="M760,120L810,58" marker-end="url(#a3)"/><path class="ln" d="M760,150H810" marker-end="url(#a3)"/><path class="ln" d="M760,180L810,242" marker-end="url(#a3)"/>
</svg>`

export const tableStatusSvg = `<svg viewBox="0 0 1000 150" role="img" aria-label="สถานะโต๊ะ: ว่าง, ถูกถือไว้, จองแล้ว และกลับเป็นว่างเมื่อยกเลิก">
<defs><marker id="a4" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="currentColor"/></marker></defs>
<rect x="60" y="40" width="200" height="60" rx="10" class="bx"/><text x="160" y="66" text-anchor="middle" class="t">ว่าง</text><text x="160" y="86" text-anchor="middle" class="m">available</text>
<rect x="400" y="40" width="200" height="60" rx="10" class="bx" style="stroke:var(--amber);stroke-width:3"/><text x="500" y="66" text-anchor="middle" class="t">ถูกถือไว้</text><text x="500" y="86" text-anchor="middle" class="m">held</text>
<rect x="740" y="40" width="200" height="60" rx="10" class="bx" style="stroke:var(--green);stroke-width:3"/><text x="840" y="66" text-anchor="middle" class="t">จองแล้ว</text><text x="840" y="86" text-anchor="middle" class="m">booked</text>
<path class="ln" d="M260,60H400" marker-end="url(#a4)"/><text x="330" y="52" text-anchor="middle" class="lbl">มีคนจอง</text>
<path class="ln" d="M600,70H740" marker-end="url(#a4)"/><text x="670" y="62" text-anchor="middle" class="lbl">การจองยืนยัน</text>
<path class="ln" d="M500,100V130H160V100" marker-end="url(#a4)"/><text x="330" y="124" text-anchor="middle" class="lbl">ยกเลิก / ย้ายโต๊ะ</text>
</svg>`
