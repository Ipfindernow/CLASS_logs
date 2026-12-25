import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Images, SwitchCamera, Zap, ZapOff } from 'lucide-react'
import { ACCEPT } from '../../lib/images'

const round = 'grid size-14 place-items-center rounded-full bg-white/10 active:scale-95'

export function CameraCapture({ count, last, onShot, onFiles, onDone }: {
  count: number; last?: string; onShot: (b: Blob) => void; onFiles: (f: File[]) => void; onDone: () => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const track = useRef<MediaStreamTrack>(null)
  const [facing, setFacing] = useState('environment')
  const [torch, setTorch] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [flash, setFlash] = useState(0)

  useEffect(() => {
    let stream: MediaStream | undefined
    let stopped = false
    setReady(false); setTorch(null); setError('')
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 2560 }, height: { ideal: 1920 } } })
        if (stopped) return stream.getTracks().forEach((t) => t.stop())
        video.current!.srcObject = stream
        track.current = stream.getVideoTracks()[0]
        if ((track.current.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setTorch(false)
      } catch {
        setError('Live camera unavailable. Allow camera access in your browser settings, or use the buttons below.')
      }
    })()
    return () => { stopped = true; stream?.getTracks().forEach((t) => t.stop()) }
  }, [facing])

  const capture = () => {
    const v = video.current!
    const scale = Math.min(1, 2600 / Math.max(v.videoWidth, v.videoHeight))
    const c = document.createElement('canvas')
    c.width = v.videoWidth * scale; c.height = v.videoHeight * scale
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
    c.toBlob((b) => b && onShot(b), 'image/jpeg', 0.9)
    setFlash((n) => n + 1)
  }
  const toggleTorch = async () => {
    try {
      await track.current!.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      setTorch(!torch)
    } catch { setTorch(null) }
  }
  const pick = (e: ChangeEvent<HTMLInputElement>) => { onFiles([...(e.target.files ?? [])]); e.target.value = '' }

  return (
    <div className="flex h-dvh flex-col bg-[#111018] text-white">
      <div className="flex items-center justify-between p-3 pt-[max(.75rem,env(safe-area-inset-top))]">
        <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold" role="status">{count} {count === 1 ? 'page' : 'pages'}</span>
        <button className="btn bg-white text-ink" disabled={!count} onClick={onDone}>Review</button>
      </div>
      <div className="relative min-h-0 flex-1">
        <video ref={video} autoPlay playsInline muted onLoadedMetadata={() => setReady(true)} className="size-full object-contain" />
        {flash > 0 && <div key={flash} className="pointer-events-none absolute inset-0 animate-[ping_.25s_ease-out_1_forwards] bg-white/30" />}
        {error && (
          <div className="absolute inset-0 grid place-content-center gap-4 p-8 text-center text-sm">
            <p>{error}</p>
            <label className="btn-primary">Open phone camera<input type="file" accept="image/*" capture="environment" hidden onChange={pick} /></label>
          </div>
        )}
        {last && <img src={last} alt="Last capture" className="absolute bottom-3 left-3 h-20 w-16 rounded-lg border-2 border-white object-cover" />}
        {torch !== null && <button className={`${round} absolute right-3 bottom-3`} onClick={toggleTorch} aria-label="Flash">{torch ? <Zap /> : <ZapOff />}</button>}
      </div>
      <div className="flex items-center justify-around p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <label className={round} aria-label="Choose from gallery"><Images /><input type="file" accept={ACCEPT} multiple hidden onChange={pick} /></label>
        <button onClick={capture} disabled={!ready || !!error} aria-label="Take photo"
          className="size-20 rounded-full border-4 border-white bg-white bg-clip-content p-1 transition active:scale-90 disabled:opacity-30" />
        <button className={round} onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label="Switch camera"><SwitchCamera /></button>
      </div>
    </div>
  )
}
