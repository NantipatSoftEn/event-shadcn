import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { CameraOff, Loader2 } from 'lucide-react'

type Detector = {
  detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]>
}
declare global {
  interface Window {
    BarcodeDetector?: new (o: { formats: string[] }) => Detector
  }
}

/**
 * Back camera view that reads QR codes. Calls onScan with the text of each new code;
 * while paused it keeps the camera on but reads nothing.
 */
export function QrScanner({
  onScan,
  paused,
}: {
  onScan: (text: string) => void
  paused: boolean
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'starting' | 'on' | 'error'>('starting')
  const [error, setError] = useState('')
  const pausedRef = useRef(paused)
  const onScanRef = useRef(onScan)
  useEffect(() => {
    pausedRef.current = paused
    onScanRef.current = onScan
  })

  useEffect(() => {
    let stream: MediaStream | null = null
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const native = window.BarcodeDetector
      ? new window.BarcodeDetector({ formats: ['qr_code'] })
      : null
    let last = ''
    let lastAt = 0

    const read = async (v: HTMLVideoElement): Promise<string | null> => {
      if (native) {
        try {
          const found = await native.detect(v)
          return found[0]?.rawValue ?? null
        } catch {
          /* fall back to jsQR below */
        }
      }
      const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight))
      canvas.width = Math.round(v.videoWidth * scale)
      canvas.height = Math.round(v.videoHeight * scale)
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
      return (
        jsQR(img.data, img.width, img.height, {
          inversionAttempts: 'dontInvert',
        })?.data ?? null
      )
    }

    const tick = async () => {
      if (stopped) return
      const v = video.current
      if (v && !pausedRef.current && v.readyState >= 2 && v.videoWidth) {
        const text = await read(v)
        // the same code held in front of the camera counts once every 3 seconds
        if (text && (text !== last || Date.now() - lastAt > 3000)) {
          last = text
          lastAt = Date.now()
          onScanRef.current(text)
        }
      }
      timer = setTimeout(tick, 150)
    }

    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new Error('เบราว์เซอร์นี้เปิดกล้องไม่ได้ (ต้องเปิดผ่าน https)')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (stopped) return
        const v = video.current!
        v.srcObject = stream
        await v.play().catch(() => undefined)
        setState('on')
        tick()
      } catch (e) {
        if (stopped) return
        const name = (e as Error).name
        setError(
          name === 'NotAllowedError'
            ? 'ไม่ได้รับอนุญาตให้ใช้กล้อง กดอนุญาตกล้องในเบราว์เซอร์แล้วลองใหม่'
            : name === 'NotFoundError'
              ? 'ไม่พบกล้องในเครื่องนี้'
              : (e as Error).message
        )
        setState('error')
      }
    })()

    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className='relative aspect-square w-full overflow-hidden rounded-xl bg-black'>
      <video ref={video} muted playsInline className='size-full object-cover' />
      {state === 'on' && (
        <div className='pointer-events-none absolute inset-[15%] rounded-2xl border-4 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]' />
      )}
      {state === 'starting' && (
        <div className='absolute inset-0 flex items-center justify-center text-white'>
          <Loader2 className='size-6 animate-spin' />
        </div>
      )}
      {state === 'error' && (
        <div className='absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white'>
          <CameraOff className='size-8' />
          {error}
        </div>
      )}
    </div>
  )
}
