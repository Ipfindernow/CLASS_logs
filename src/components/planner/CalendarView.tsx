import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { KINDS, useItems } from '../../api/planner'
import { today } from '../../lib/format'
import { LoadError } from '../ui'
import { ItemForm, ItemList } from './Items'

type View = 'month' | 'week' | 'day'
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => new Date(`${s}T12:00:00`)

export function CalendarView() {
  const [view, setView] = useState<View>('month')
  const [selected, setSelected] = useState(today())
  const [adding, setAdding] = useState(false)
  const { data = [], isError, refetch } = useItems()
  if (isError) return <LoadError onRetry={() => refetch()} />

  const at = parse(selected)
  const start = view === 'month' ? new Date(at.getFullYear(), at.getMonth(), 1, 12) : new Date(at)
  start.setDate(start.getDate() - start.getDay())
  const length = view === 'day' ? 0 : view === 'week' ? 7
    : Math.ceil((new Date(at.getFullYear(), at.getMonth(), 1).getDay() + new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate()) / 7) * 7
  const days = Array.from({ length }, (_, i) => iso(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12)))
  const step = (n: number) => {
    const d = parse(selected)
    if (view === 'month') d.setMonth(d.getMonth() + n, 1)
    else d.setDate(d.getDate() + n * (view === 'week' ? 7 : 1))
    setSelected(iso(d))
  }

  return (
    <section className="card p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-1">
        <h2 className="mr-auto text-lg font-semibold">{at.toLocaleDateString('en', view === 'day' ? { weekday: 'long', month: 'long', day: 'numeric' } : { month: 'long', year: 'numeric' })}</h2>
        {(['month', 'week', 'day'] as View[]).map((x) => (
          <button key={x} aria-pressed={view === x} onClick={() => setView(x)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize ${view === x ? 'bg-ink text-paper' : 'text-muted'}`}>{x}</button>
        ))}
        <button className="icon-btn size-9" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft className="size-4" /></button>
        <button className="rounded-lg px-2 text-xs font-semibold text-brand" onClick={() => setSelected(today())}>Today</button>
        <button className="icon-btn size-9" aria-label="Next" onClick={() => step(1)}><ChevronRight className="size-4" /></button>
      </div>
      {view !== 'day' && (
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <p key={d} className="bg-surface py-1 text-center text-[11px] font-semibold text-muted">{d}</p>)}
          {days.map((d) => {
            const list = data.filter((i) => i.due_date === d)
            return (
              <button key={d} onClick={() => setSelected(d)} aria-label={`${d}, ${list.length} items`}
                className={`min-w-0 p-1 text-left align-top ${view === 'week' ? 'min-h-32' : 'min-h-14 sm:min-h-20'} ${d === selected ? 'bg-brand-soft' : 'bg-surface'} ${view === 'month' && parse(d).getMonth() !== at.getMonth() ? 'text-muted/50' : ''}`}>
                <span className={`grid size-6 place-items-center rounded-full text-xs ${d === today() ? 'bg-brand font-bold text-white' : ''}`}>{+d.slice(8)}</span>
                {list.slice(0, view === 'week' ? 6 : 2).map((i) => (
                  <span key={i.id} className="mt-0.5 block truncate rounded px-1 text-[10px] font-medium text-white sm:text-[11px]" style={{ background: KINDS[i.kind].color, opacity: i.done ? 0.45 : 1 }}>{i.title}</span>
                ))}
                {list.length > (view === 'week' ? 6 : 2) && <span className="text-[10px] text-muted">+{list.length - (view === 'week' ? 6 : 2)}</span>}
              </button>
            )
          })}
        </div>
      )}
      <div className="mt-3 flex items-center justify-between">
        <p className="eyebrow">{parse(selected).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</p>
        <button className="btn-secondary" onClick={() => setAdding(true)}><Plus className="size-4" /> Add</button>
      </div>
      <ItemList items={data.filter((i) => i.due_date === selected)} empty="Nothing planned for this day." />
      {adding && <ItemForm item={{ kind: 'test', due_date: selected }} onClose={() => setAdding(false)} />}
    </section>
  )
}
