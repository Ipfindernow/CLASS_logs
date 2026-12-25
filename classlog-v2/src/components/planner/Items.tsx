import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { daysUntil, dueLabel, KINDS, useWrite, type Item, type Kind } from '../../api/planner'
import { useSubjects } from '../../hooks/queries'
import { formatDay, today } from '../../lib/format'
import { ConfirmDialog, Modal, Spinner } from '../ui'

export function ItemForm({ item, onClose }: { item: Partial<Item> & { kind: Kind }; onClose: () => void }) {
  const [v, set] = useState({ title: '', description: '', due_date: today(), remind_days: 2 as number | null, subject_id: null as string | null, ...item })
  const [confirming, setConfirming] = useState(false)
  const { data: subjects } = useSubjects()
  const { save, remove } = useWrite<Item>('planner_items')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (v.title.trim()) save.mutate({ ...v, title: v.title.trim() }, { onSuccess: onClose })
  }
  if (confirming)
    return <ConfirmDialog title="Delete this item?" message={v.title} busy={remove.isPending} onClose={() => setConfirming(false)}
      onConfirm={() => remove.mutate(item.id!, { onSuccess: onClose })} />
  return (
    <Modal title={`${item.id ? 'Edit' : 'New'} ${KINDS[v.kind].label.toLowerCase()}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {!item.id && (
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-ink/5 p-1">
            {(Object.keys(KINDS) as Kind[]).map((k) => (
              <button type="button" key={k} aria-pressed={v.kind === k} onClick={() => set({ ...v, kind: k })}
                className={`btn ${v.kind === k ? 'bg-surface text-ink' : 'text-muted'}`}>{KINDS[k].label}</button>
            ))}
          </div>
        )}
        <label className="label">Name<input className="field" required autoFocus maxLength={120} value={v.title} onChange={(e) => set({ ...v, title: e.target.value })} /></label>
        <label className="label">Subject
          <select className="field" value={v.subject_id ?? ''} onChange={(e) => set({ ...v, subject_id: e.target.value || null })}>
            <option value="">None</option>
            {subjects?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="label">{v.kind === 'homework' ? 'Due date' : 'Date'}<input type="date" className="field" required value={v.due_date} onChange={(e) => set({ ...v, due_date: e.target.value })} /></label>
          <label className="label">Remind me
            <select className="field" value={v.remind_days ?? ''} onChange={(e) => set({ ...v, remind_days: e.target.value === '' ? null : +e.target.value })}>
              <option value="">Never</option>
              {[0, 1, 2, 3, 5, 7, 14, 30].map((n) => <option key={n} value={n}>{n === 0 ? 'On the day' : `${n} days before`}</option>)}
            </select>
          </label>
        </div>
        <label className="label">Description (optional)<textarea className="field" rows={3} value={v.description} onChange={(e) => set({ ...v, description: e.target.value })} /></label>
        <div className="flex justify-between gap-2 pt-1">
          {item.id ? <button type="button" className="btn-ghost -ml-3 text-red-600" onClick={() => setConfirming(true)}>Delete</button> : <span />}
          <button className="btn-primary" disabled={save.isPending}>{save.isPending && <Spinner />} Save</button>
        </div>
      </form>
    </Modal>
  )
}

/** One line per item. Click it to edit or delete. */
export function ItemList({ items, empty, showKind }: { items: Item[]; empty: string; showKind?: boolean }) {
  const { data: subjects } = useSubjects()
  const { save } = useWrite<Item>('planner_items')
  const [editing, setEditing] = useState<Item>()
  return (
    <>
      {!items.length ? <p className="border-t border-line py-3 text-[13px] text-muted">{empty}</p> : (
        <ul className="rows">
          {items.map((i) => {
            const days = daysUntil(i.due_date)
            const meta = [showKind && KINDS[i.kind].label, subjects?.find((s) => s.id === i.subject_id)?.name].filter(Boolean).join(' · ')
            return (
              <li key={i.id} className="flex items-center gap-3">
                {i.kind === 'homework' ? (
                  <button aria-label={`${i.done ? 'Reopen' : 'Complete'} ${i.title}`} onClick={() => save.mutate({ id: i.id, done: !i.done })}
                    className="-m-2 shrink-0 p-2">
                    <span className={`grid size-4 place-items-center rounded border ${i.done ? 'border-brand bg-brand text-paper' : 'border-ink/30'}`}>
                      {i.done && <Check className="size-3" />}
                    </span>
                  </button>
                ) : <span className="mx-1 size-2 shrink-0 rounded-full" style={{ background: KINDS[i.kind].color }} />}
                <button className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 text-left" onClick={() => setEditing(i)}>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[13px] font-medium ${i.done ? 'text-muted line-through' : ''}`}>{i.title}</span>
                    {meta && <span className="block truncate text-xs text-muted">{meta}</span>}
                  </span>
                  <span className={`shrink-0 text-xs ${!i.done && days < 0 ? 'font-medium text-red-600' : 'text-muted'}`}>
                    {!i.done && days <= 7 ? dueLabel(i.due_date) : formatDay(i.due_date)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {editing && <ItemForm item={editing} onClose={() => setEditing(undefined)} />}
    </>
  )
}
