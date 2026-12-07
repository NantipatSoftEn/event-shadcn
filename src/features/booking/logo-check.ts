export const LOGO_MIN = 500

/** Logos show on the table in the plan: big enough, and not a long banner. */
export async function checkLogo(f: File) {
  const bmp = await createImageBitmap(f).catch(() => null)
  if (!bmp) return 'เปิดรูปโลโก้ไม่ได้ ลองไฟล์อื่น'
  const { width: w, height: h } = bmp
  bmp.close()
  if (Math.min(w, h) < LOGO_MIN)
    return `โลโก้เล็กไป (${w}×${h} px) ต้องอย่างน้อย ${LOGO_MIN}×${LOGO_MIN} px`
  if (Math.max(w, h) / Math.min(w, h) > 2)
    return `สัดส่วนโลโก้ยาวเกินไป (${w}×${h} px) ใช้ภาพสี่เหลี่ยมจัตุรัสหรือใกล้เคียง`
  return null
}
