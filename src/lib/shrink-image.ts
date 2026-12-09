/** Shop logos show small on the plan: 600 px is plenty (the logo check asks for at least 500). */
export const LOGO_MAX_PX = 600

/** Uploaded files are served from paths that never change: let browsers and the CDN keep them a year. */
export const LONG_CACHE = '31536000'

/**
 * Make a photo smaller before upload: at most `max` px on its longest side,
 * re-encoded as WebP (JPEG where WebP is not supported).
 * Returns the original file when it is already small, is not a still image
 * (GIF, SVG), cannot be read, or would not get smaller.
 */
export async function shrinkImage(
  file: File,
  { max, quality = 0.85 }: { max: number; quality?: number }
): Promise<File> {
  if (!/^image\/(png|jpe?g|webp|heic|heif|avif|bmp)$/i.test(file.type))
    return file
  const bmp = await createImageBitmap(file).catch(() => null)
  if (!bmp) return file
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  // already small in pixels and bytes: keep as is
  if (scale === 1 && file.size < 300 * 1024) {
    bmp.close()
    return file
  }
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bmp.close()
    return file
  }
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  const blob = await new Promise<Blob | null>((res) =>
    canvas.toBlob(res, 'image/webp', quality)
  )
  // Safari before 14 gives PNG for an unknown type: fall back to JPEG unless the image may be transparent
  let out = blob?.type === 'image/webp' ? blob : null
  if (!out && !/png|webp/i.test(file.type))
    out = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, 'image/jpeg', quality)
    )
  if (!out || out.size >= file.size) return file
  const ext = out.type === 'image/webp' ? 'webp' : 'jpg'
  const name = file.name.replace(/\.[^.]+$/, '') + '.' + ext
  return new File([out], name, { type: out.type })
}
