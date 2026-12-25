import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Camera, ImagePlus, RotateCcw, Upload, X } from 'lucide-react'
import { useUploads } from '../../context/UploadContext'
import { ACCEPT } from '../../lib/images'
import { plural } from '../../lib/format'
import { Spinner } from '../ui'
import { ImageCategorySelector } from '../scanner/ImageCategorySelector'

export function Uploader({ lesson, nextOrder, draft }: { lesson: { id: string; subject_id: string }; nextOrder: number; draft?: boolean }) {
  const { items, add, start, retry, remove, setCategory, move } = useUploads()
  const [dragging, setDragging] = useState(false)
  const gallery = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const mine = items.filter((i) => i.lessonId === lesson.id)
  const staged = mine.filter((i) => i.status === 'staged')

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    add(lesson, Array.from(e.target.files ?? []))
    e.target.value = '' // so the same file can be chosen again
  }
  const onDrag = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    setDragging(e.type !== 'dragleave' || e.currentTarget.contains(e.relatedTarget as Node))
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    add(lesson, Array.from(e.dataTransfer.files))
  }

  return (
    <section aria-label="Add photos">
      <div onDragEnter={onDrag} onDragOver={onDrag} onDragLeave={onDrag} onDrop={onDrop}
        className={`rounded-3xl border-2 border-dashed p-5 text-center transition ${
          dragging ? 'border-brand bg-brand-soft' : 'border-stone-300 bg-surface/60'}`}>
        <p className="mb-3 hidden text-sm text-muted sm:block">
          {dragging ? 'Drop to add these photos' : 'Drag photos here, or'}
        </p>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <button type="button" className="btn-primary" onClick={() => gallery.current?.click()}><ImagePlus className="size-5" /> Add pages</button>
          <button type="button" className="btn-secondary" onClick={() => camera.current?.click()}><Camera className="size-5" /> Take a photo</button>
        </div>
        <p className="mt-3 text-xs text-muted">JPG, PNG or WEBP</p>
        <input ref={gallery} data-testid="gallery-input" type="file" accept={ACCEPT} multiple hidden onChange={pick} />
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      </div>

      {mine.length > 0 && (
        <div className="card mt-3 p-3">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
            {mine.map((item) => (
              <li key={item.id} className="animate-rise">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-stone-100">
                <img src={item.preview} alt={item.file.name} className="size-full object-cover" />
                {(item.status === 'queued' || item.status === 'uploading') && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/55 text-white">
                    <Spinner className="size-5" />
                    <span className="text-xs font-semibold">{Math.round(item.progress * 100)}%</span>
                    <progress className="absolute inset-x-2 bottom-2 h-1.5 w-[calc(100%-1rem)] accent-white" value={item.progress} max={1} />
                  </div>
                )}
                {item.status === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-900/75 p-1 text-center text-white">
                    <span className="line-clamp-2 text-[11px] leading-tight">{item.error}</span>
                    <button type="button" className="btn min-h-9 bg-surface px-3 text-xs text-ink" onClick={() => retry(item.id)}>
                      <RotateCcw className="size-3.5" /> Retry
                    </button>
                  </div>
                )}
                {(item.status === 'staged' || item.status === 'error') && (
                  <button type="button" onClick={() => remove(item.id)} aria-label={`Remove ${item.file.name}`}
                    className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-ink/70 text-white">
                    <X className="size-4" />
                  </button>
                )}
              </div>
                {item.status === 'staged' && (
                  <div className="mt-1 space-y-1">
                    <ImageCategorySelector value={item.category} onChange={(c) => setCategory(item.id, c)} />
                    <div className="flex justify-center">
                      <button type="button" className="icon-btn size-9" aria-label="Move earlier" onClick={() => move(item.id, -1)}>←</button>
                      <button type="button" className="icon-btn size-9" aria-label="Move later" onClick={() => move(item.id, 1)}>→</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!draft && staged.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => staged.forEach((i) => remove(i.id))}>Clear</button>
              <button type="button" className="btn-primary" onClick={() => start(lesson.id, nextOrder)}>
                <Upload className="size-4" /> Upload {plural(staged.length, 'photo')}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
