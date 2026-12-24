import { useState } from 'react'
import { ArrowLeft, ArrowRight, Camera, Check, Crop, RotateCw, Trash2, X } from 'lucide-react'
import { CATEGORIES, type Category, type Shot } from './categories'

/** Rotates by 90° or trims [top, right, bottom, left] percentages. */
async function edit(blob: Blob, turn: boolean, [t, r, b, l]: number[] = [0, 0, 0, 0]) {
  const img = await createImageBitmap(blob)
  const w = img.width * (1 - (l + r) / 100), h = img.height * (1 - (t + b) / 100)
  const c = document.createElement('canvas')
  c.width = turn ? h : w; c.height = turn ? w : h
  const ctx = c.getContext('2d')!
  if (turn) { ctx.translate(h, 0); ctx.rotate(Math.PI / 2) }
  ctx.drawImage(img, img.width * l / 100, img.height * t / 100, w, h, 0, 0, w, h)
  img.close()
  return new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('Edit failed'))), 'image/jpeg', 0.92))
}

export function PhotoReview({ shots, setShots, locked, busy, error, onBack, onRetake, onUpload }: {
  shots: Shot[]; setShots: (f: (s: Shot[]) => Shot[]) => void; locked: boolean; busy: boolean; error: string
  onBack: () => void; onRetake: (key: string) => void; onUpload: () => void
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [open, setOpen] = useState<string>()
  const [crop, setCrop] = useState<number[] | null>(null)
  const index = shots.findIndex((s) => s.key === open)
  const shot = shots[index]
  const patch = (keys: string[], v: Partial<Shot>) => setShots((all) => all.map((s) => (keys.includes(s.key) ? { ...s, ...v } : s)))
  const apply = async (turn: boolean, box?: number[]) => {
    const blob = await edit(shot.blob, turn, box)
    URL.revokeObjectURL(shot.url)
    patch([shot.key], { blob, url: URL.createObjectURL(blob) })
    setCrop(null)
  }
  const move = (by: number) => setShots((all) => {
    const next = [...all]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    return next
  })
  const picker = (keys: string[], current?: Category) => (
    <div className="grid grid-cols-3 gap-2">
      {Object.entries(CATEGORIES).map(([id, { label, icon: Icon, color }]) => (
        <button key={id} disabled={locked} aria-pressed={current === id} onClick={() => patch(keys, { category: id as Category })}
          className="card grid justify-items-center gap-1 py-2 text-xs font-semibold text-ink"
          style={current === id ? { borderColor: color, background: `${color}14` } : undefined}>
          <Icon className="size-5" style={{ color }} />{label}
        </button>
      ))}
    </div>
  )
  const done = shots.filter((s) => s.done).length

  return (
    <div className="min-h-dvh px-4 pb-52">
      <header className="flex items-center justify-between py-3">
        <button className="btn-ghost -ml-3" disabled={locked} onClick={onBack}><Camera className="size-4" /> Add more</button>
        <button className="btn-ghost -mr-3" onClick={() => setSelected(selected.length === shots.length ? [] : shots.map((s) => s.key))}>
          {selected.length === shots.length ? 'Clear' : 'Select all'}
        </button>
      </header>
      <h1 className="mb-1 text-2xl font-semibold">Review {shots.length} {shots.length === 1 ? 'page' : 'pages'}</h1>
      <p className="mb-4 text-sm text-muted">Tap a page to edit it. Tap its circle to select.</p>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {shots.map((s, i) => {
          const { label, icon: Icon, color } = CATEGORIES[s.category]
          const on = selected.includes(s.key)
          return (
            <li key={s.key} className="card relative animate-rise overflow-hidden" style={{ borderTop: `3px solid ${color}` }}>
              <button className="block w-full" disabled={locked} onClick={() => setOpen(s.key)} aria-label={`Edit page ${i + 1}`}>
                <img src={s.url} alt="" className="aspect-[3/4] w-full object-cover" />
              </button>
              <button aria-label={`Select page ${i + 1}`} aria-pressed={on}
                onClick={() => setSelected(on ? selected.filter((k) => k !== s.key) : [...selected, s.key])}
                className={`absolute top-2 right-2 grid size-9 place-items-center rounded-full border-2 border-white shadow ${on ? 'bg-brand text-white' : 'bg-black/30'}`}>
                {on && <Check className="size-4" />}
              </button>
              <p className="flex items-center gap-1.5 p-2 text-xs font-medium"><Icon className="size-3.5" style={{ color }} />{i + 1} · {label}{s.done && <Check className="ml-auto size-4 text-emerald-600" />}</p>
              {locked && <progress className="block h-1 w-full accent-brand" value={s.done ? 1 : (s.progress ?? 0) * 0.95} max={1} />}
            </li>
          )
        })}
      </ol>
      <footer className="fixed inset-x-0 bottom-0 space-y-3 border-t border-line bg-paper/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
        {selected.length > 0 && !locked && <><p className="text-xs text-muted">Set category for {selected.length} selected</p>{picker(selected)}</>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button className="btn-primary w-full" disabled={busy || !shots.length} onClick={onUpload}>
          {busy ? `Uploading ${done} of ${shots.length}…` : locked ? 'Retry upload' : 'Upload to lesson'}
        </button>
      </footer>
      {shot && !locked && (
        <div role="dialog" aria-label="Edit page" className="fixed inset-0 z-10 flex flex-col gap-3 bg-paper p-4">
          <div className="flex justify-between">
            <span className="self-center font-semibold">Page {index + 1}</span>
            <button className="icon-btn" aria-label="Close" onClick={() => { setOpen(undefined); setCrop(null) }}><X /></button>
          </div>
          <div className="grid min-h-0 flex-1 place-items-center [container-type:size]">
            <div className="relative overflow-hidden">
              <img src={shot.url} alt="" className="block max-h-[100cqh] max-w-full" />
              {crop && <div className="absolute border-2 border-white shadow-[0_0_0_999px_rgb(0_0_0/0.55)]" style={{ inset: crop.map((v) => `${v}%`).join(' ') }} />}
            </div>
          </div>
          {crop ? (
            <>
              {['Top', 'Right', 'Bottom', 'Left'].map((name, i) => (
                <label key={name} className="flex items-center gap-3 text-xs"><span className="w-12">{name}</span>
                  <input type="range" min={0} max={45} value={crop[i]} className="flex-1 accent-brand"
                    onChange={(e) => setCrop(crop.map((v, j) => (j === i ? +e.target.value : v)))} />
                </label>
              ))}
              <div className="grid grid-cols-2 gap-2">
                <button className="btn-secondary" onClick={() => setCrop(null)}>Cancel</button>
                <button className="btn-primary" onClick={() => void apply(false, crop)}>Apply crop</button>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between">
                <button className="icon-btn" disabled={!index} onClick={() => move(-1)} aria-label="Move earlier"><ArrowLeft /></button>
                <button className="icon-btn" onClick={() => void apply(true)} aria-label="Rotate"><RotateCw /></button>
                <button className="icon-btn" onClick={() => setCrop([0, 0, 0, 0])} aria-label="Crop"><Crop /></button>
                <button className="icon-btn" onClick={() => { setOpen(undefined); onRetake(shot.key) }} aria-label="Retake"><Camera /></button>
                <button className="icon-btn text-red-600" aria-label="Delete" onClick={() => {
                  setShots((all) => all.filter((s) => s.key !== shot.key)); setSelected((k) => k.filter((x) => x !== shot.key))
                }}><Trash2 /></button>
                <button className="icon-btn" disabled={index === shots.length - 1} onClick={() => move(1)} aria-label="Move later"><ArrowRight /></button>
              </div>
              {picker([shot.key], shot.category)}
            </>
          )}
        </div>
      )}
    </div>
  )
}
