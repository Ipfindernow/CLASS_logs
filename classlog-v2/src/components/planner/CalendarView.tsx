import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { KINDS, useItems } from '../../api/planner'
import { today } from '../../lib/format'
import { ItemForm, ItemList } from './Items'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => new Date(`${s}T12:00:00`)

/** A compact calendar. Days show a dot per kind; picking a day lists its items underneath. */
export function CalendarView() {
  const [week, setWeek] = useState(false)
  const [cursor, setCursor] = useState(today())
  const [selected, setSelected] = useState<string>()
  const [adding, setAdding] = useState(false)
  const { data = [] } = useItems()

  const at = parse(cursor)
  const start = week ? new Date(at) : new Date(at.getFullYear(), at.getMonth(), 1, 12)
  start.setDate(start.getDate() - start.getDay())
  const length = week ? 7
    : Math.ceil((new Date(at.getFullYear(), at.getMonth(), 1).getDay() + new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate()) / 7) * 7
  const days = Array.from({ length }, (_, i) => iso(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12)))
  const step = (n: number) => {
    const d = parse(cursor)
    if (week) d.setDate(d.getDate() + n * 7)
    else d.setMonth(d.getMonth() + n, 1)
    setCursor(iso(d))
    setSelected(undefined)
  }

  return (
    <section aria-label="Calendar">
      <div className="mb-2 flex items-center">
        <h2 className="section-title mr-auto">{at.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2>
        <button className="btn-ghost px-2" onClick={() => setWeek(!week)}>{week ? 'Month' : 'Week'}</button>
        <button className="btn-ghost px-2" onClick={() => { setCursor(today()); setSelected(today()) }}>Today</button>
        <button className="icon-btn" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft className="size-4" /></button>
        <button className="icon-btn" aria-label="Next" onClick={() => step(1)}><ChevronRight className="size-4" /></button>
      </div>
      <div className="card grid grid-cols-7 gap-y-1 p-2 text-center">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="py-1 text-[11px] text-muted">{d}</span>)}
        {days.map((d) => {
          const list = data.filter((i) => i.due_date === d && !i.done)
          const outside = !week && parse(d).getMonth() !== at.getMonth()
          return (
            <button key={d} aria-label={`${d}, ${list.length} items`} aria-pressed={d === selected}
              onClick={() => setSelected(d === selected ? undefined : d)}
              className={`flex h-10 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-xs hover:bg-ink/5 ${d === selected ? 'bg-ink/10' : ''} ${outside ? 'text-muted/50' : ''}`}>
              <span className={`grid size-6 place-items-center rounded-full ${d === today() ? 'bg-ink font-semibold text-paper' : ''}`}>{+d.slice(8)}</span>
              <span className="flex h-1 gap-0.5">
                {[...new Set(list.map((i) => i.kind))].map((k) => <span key={k} className="size-1 rounded-full" style={{ background: KINDS[k].color }} />)}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex gap-4 px-1">
        {Object.values(KINDS).map((k) => (
          <span key={k.label} className="flex items-center gap-1.5 text-[11px] text-muted"><span className="size-1.5 rounded-full" style={{ background: k.color }} />{k.label}</span>
        ))}
      </div>
      {selected && (
        <div className="mt-5">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="section-title">{parse(selected).toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' })}</h3>
            <button className="btn-ghost" onClick={() => setAdding(true)}><Plus className="size-4" /> Add</button>
          </div>
          <ItemList showKind items={data.filter((i) => i.due_date === selected)} empty="Nothing planned." />
        </div>
      )}
      {adding && <ItemForm item={{ kind: 'test', due_date: selected }} onClose={() => setAdding(false)} />}
    </section>
  )
}
