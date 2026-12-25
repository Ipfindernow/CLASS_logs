import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Download, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react'
import { toast } from 'sonner'
import type { LessonImage } from '../../types'
import { Spinner } from '../ui'

interface View { zoom: number; x: number; y: number }
const FIT: View = { zoom: 1, x: 0, y: 0 }
const MAX_ZOOM = 6

export function ImageViewer({ images, urls, start, onClose }: {
  images: LessonImage[]; urls?: Record<string, string>; start: number; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(start)
  const [view, setView] = useState<View>(FIT)
  const [rotation, setRotation] = useState(0)
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const swipe = useRef<{ x: number; y: number } | null>(null)

  const safeIndex = Math.min(index, images.length - 1)
  const image = images[safeIndex]
  const url = image && urls?.[image.storage_path]

  useEffect(() => {
    const d = dialog.current!
    if (!d.open) d.showModal()
    document.body.style.overflow = 'hidden'
    return () => { d.close(); document.body.style.overflow = '' }
  }, [])

  useEffect(() => {
    const el = stage.current!
    const observer = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const go = useCallback((step: number) => {
    setIndex((i) => {
      const next = Math.min(images.length - 1, Math.max(0, i + step))
      if (next !== i) { setView(FIT); setRotation(0); setNatural(null) }
      return next
    })
  }, [images.length])

  const zoomBy = useCallback((factor: number) => {
    setView((v) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom * factor))
      const k = zoom / v.zoom
      return zoom === 1 ? FIT : { zoom, x: v.x * k, y: v.y * k }
    })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === '+' || e.key === '=') zoomBy(1.3)
      else if (e.key === '-') zoomBy(1 / 1.3)
      else if (e.key === '0') setView(FIT)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, zoomBy])

  // fit the (possibly rotated) picture inside the stage
  const sideways = rotation % 180 !== 0
  const scale = natural
    ? Math.min(box.w / (sideways ? natural.h : natural.w), box.h / (sideways ? natural.w : natural.h))
    : 0

  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    swipe.current = pointers.current.size === 1 ? { x: e.clientX, y: e.clientY } : null
  }
  const move = (e: PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const now = { x: e.clientX, y: e.clientY }
    if (pointers.current.size === 2) {
      const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)![1]
      const before = Math.hypot(prev.x - other.x, prev.y - other.y)
      if (before > 0) zoomBy(Math.hypot(now.x - other.x, now.y - other.y) / before)
    } else if (view.zoom > 1) {
      setView((v) => {
        const maxX = (box.w * (v.zoom - 1)) / 2
        const maxY = (box.h * (v.zoom - 1)) / 2
        return {
          ...v,
          x: Math.max(-maxX, Math.min(maxX, v.x + now.x - prev.x)),
          y: Math.max(-maxY, Math.min(maxY, v.y + now.y - prev.y)),
        }
      })
    }
    pointers.current.set(e.pointerId, now)
  }
  const up = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const from = swipe.current
    swipe.current = null
    if (!from || view.zoom > 1) return
    const dx = e.clientX - from.x
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - from.y) * 1.5) go(dx < 0 ? 1 : -1)
  }

  const download = async () => {
    try {
      const blob = await (await fetch(url!)).blob()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      // large photos are re-encoded on upload, so match the extension to the stored file
      link.download = image.file_name.replace(/\.[^.]*$/, '') + image.storage_path.slice(image.storage_path.lastIndexOf('.'))
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch {
      toast.error('Download failed. Please try again.')
    }
  }

  const tool = 'grid size-11 place-items-center rounded-xl hover:bg-white/10 disabled:opacity-30'
  return (
    <dialog ref={dialog} className="viewer" aria-label="Photo viewer" onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <p className="min-w-0 truncate text-sm" aria-live="polite">Page {safeIndex + 1} of {images.length}</p>
          <button className={tool} onClick={onClose} aria-label="Close viewer"><X /></button>
        </div>

        <div ref={stage} data-testid="stage"
          className={`relative min-h-0 flex-1 touch-none overflow-hidden select-none ${view.zoom > 1 ? 'cursor-grab' : ''}`}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onDoubleClick={() => (view.zoom > 1 ? setView(FIT) : zoomBy(2.5))}
          onWheel={(e) => zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15)}>
          {!natural && <div className="absolute inset-0 grid place-items-center"><Spinner className="size-8" /></div>}
          {url && (
            <img key={image.id} src={url} alt={`Page ${safeIndex + 1}: ${image.file_name}`} draggable={false}
              onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="absolute top-1/2 left-1/2 max-w-none"
              style={{
                width: natural ? natural.w * scale : undefined,
                height: natural ? natural.h * scale : undefined,
                opacity: natural ? 1 : 0,
                transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) scale(${view.zoom}) rotate(${rotation}deg)`,
              }} />
          )}
        </div>

        <div className="flex items-center justify-center gap-1 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <button className={tool} onClick={() => go(-1)} disabled={safeIndex === 0} aria-label="Previous page"><ChevronLeft /></button>
          <button className={tool} onClick={() => zoomBy(1 / 1.4)} disabled={view.zoom <= 1} aria-label="Zoom out"><ZoomOut className="size-5" /></button>
          <span className="w-12 text-center text-xs tabular-nums">{Math.round(view.zoom * 100)}%</span>
          <button className={tool} onClick={() => zoomBy(1.4)} disabled={view.zoom >= MAX_ZOOM} aria-label="Zoom in"><ZoomIn className="size-5" /></button>
          <button className={tool} onClick={() => { setRotation((r) => r + 90); setView(FIT) }} aria-label="Rotate"><RotateCw className="size-5" /></button>
          <button className={tool} onClick={download} disabled={!url} aria-label="Download photo"><Download className="size-5" /></button>
          <button className={tool} onClick={() => go(1)} disabled={safeIndex === images.length - 1} aria-label="Next page"><ChevronRight /></button>
        </div>
      </div>
    </dialog>
  )
}
