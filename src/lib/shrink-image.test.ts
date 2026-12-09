import { describe, expect, it } from 'vitest'
import { shrinkImage } from './shrink-image'

async function photo(w: number, h: number, type = 'image/png') {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  // noise so the file is not tiny
  const img = ctx.createImageData(w, h)
  for (let i = 0; i < img.data.length; i++) img.data[i] = (i * 2654435761) % 256
  ctx.putImageData(img, 0, 0)
  const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), type))
  return new File([blob], 'logo.png', { type })
}

describe('shrinkImage', () => {
  it('scales a big image down to the max side', async () => {
    const out = await shrinkImage(await photo(2000, 1000), { max: 600 })
    expect(out.type).toBe('image/webp')
    expect(out.name).toBe('logo.webp')
    const bmp = await createImageBitmap(out)
    expect([bmp.width, bmp.height]).toEqual([600, 300])
  })

  it('keeps a small image as it is', async () => {
    const f = await photo(100, 100)
    expect(await shrinkImage(f, { max: 600 })).toBe(f)
  })

  it('keeps files that are not still images', async () => {
    const f = new File(['GIF89a'], 'a.gif', { type: 'image/gif' })
    expect(await shrinkImage(f, { max: 600 })).toBe(f)
  })
})
