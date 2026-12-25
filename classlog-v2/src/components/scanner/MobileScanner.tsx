import { useEffect, useState } from 'react'
import { CircleCheck } from 'lucide-react'
import { putWithProgress, scan } from '../../api/scanner'
import { prepareImage, validateImage } from '../../lib/images'
import { errorMessage } from '../../lib/format'
import { Spinner } from '../ui'
import { CameraCapture } from './CameraCapture'
import { PhotoReview } from './PhotoReview'
import type { Shot } from './categories'

const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16)).join('')
function deviceId() {
  try {
    const id = localStorage.getItem('scan-device') ?? uid()
    localStorage.setItem('scan-device', id)
    return id
  } catch { return fallback }
}
const fallback = uid()

export default function MobileScanner() {
  const [auth] = useState(() => ({ token: location.hash.slice(1), device: deviceId() }))
  const [info, setInfo] = useState<{ lesson: string; subject: string }>()
  const [shots, setShots] = useState<Shot[]>([])
  const [view, setView] = useState<'camera' | 'review' | 'done'>('camera')
  const [retake, setRetake] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [locked, setLocked] = useState(false)
  const [error, setError] = useState('')
  const [fatal, setFatal] = useState('')

  useEffect(() => { scan<{ lesson: string; subject: string }>('open', auth).then(setInfo, (e) => setFatal(errorMessage(e))) }, [auth])
  useEffect(() => {
    if (!shots.length || view === 'done') return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [shots.length, view])

  const add = (blob: Blob) => {
    const url = URL.createObjectURL(blob)
    if (retake) {
      setShots((all) => all.map((s) => (s.key === retake ? { ...s, blob, url } : s)))
      setRetake(undefined); setView('review')
    } else setShots((all) => [...all, { key: uid(), blob, url, category: 'normal' }])
  }
  const addFiles = async (files: File[]) => {
    setError('')
    for (const file of retake ? files.slice(0, 1) : files) {
      const problem = validateImage(file)
      if (problem) { alert(problem); continue }
      try { add(await prepareImage(file)) } catch (e) { alert(errorMessage(e)) }
    }
  }

  const upload = async () => {
    setBusy(true); setLocked(true); setError('')
    const patch = (key: string, v: Partial<Shot>) => setShots((all) => all.map((s) => (s.key === key ? { ...s, ...v } : s)))
    try {
      for (const [index, shot] of shots.entries()) {
        if (shot.done) continue
        let { path, sent } = shot
        if (!sent) {
          const signed = await scan<{ path: string; url: string }>('sign', { ...auth, total: shots.length })
          path = signed.path
          await putWithProgress(signed.url, shot.blob, (progress) => patch(shot.key, { progress }))
          patch(shot.key, { path, sent: true })
        }
        await scan('commit', { ...auth, path, index, category: shot.category })
        patch(shot.key, { done: true })
      }
      await scan('finish', auth)
      setView('done')
    } catch (e) { setError(`${errorMessage(e)} Your pages are still here.`) }
    setBusy(false)
  }

  const center = 'grid min-h-dvh place-content-center justify-items-center gap-3 p-8 text-center'
  if (fatal) return <main className={center}><h1 className="text-2xl font-semibold">Can't connect</h1><p className="text-muted">{fatal}</p></main>
  if (!info) return <main className={center}><Spinner className="size-8" /></main>
  if (view === 'done') return (
    <main className={`${center} animate-rise`}>
      <CircleCheck className="size-20 text-emerald-600" />
      <h1 className="text-2xl font-semibold">{shots.length} {shots.length === 1 ? 'page' : 'pages'} uploaded</h1>
      <p className="text-muted">Added to {info.subject} · {info.lesson}. You can close this page.</p>
    </main>
  )
  return view === 'camera'
    ? <CameraCapture count={shots.length} last={shots.at(-1)?.url} onShot={add} onFiles={addFiles} onDone={() => { setRetake(undefined); setView('review') }} />
    : <PhotoReview shots={shots} setShots={setShots} locked={locked} busy={busy} error={error} onUpload={upload}
        onBack={() => setView('camera')} onRetake={(key) => { setRetake(key); setView('camera') }} />
}
