import { useState, type FormEvent } from 'react'
import { Check, Pencil, Trash2 } from 'lucide-react'
import { daysUntil, dueLabel, KINDS, useWrite, type Item, type Kind } from '../../api/planner'
import { useSubjects } from '../../hooks/queries'
import { formatDay, today } from '../../lib/format'
import { ConfirmDialog, Modal, Spinner } from '../ui'

export function ItemForm({ item, onClose }: { item: Partial<Item> & { kind: Kind }; onClose: () => void }) {
  const [v, set] = useState({ title: '', description: '', due_date: today(), remind_days: 2 as number | null, subject_id: null as string | null, ...item })
  const { data: subjects } = useSubjects()
  const { save } = useWrite<Item>('planner_items')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (v.title.trim()) save.mutate({ ...v, title: v.title.trim() }, { onSuccess: onClose })
  }
  return (
    <Modal title={`${item.id ? 'Edit' : 'New'} ${KINDS[v.kind].label.toLowerCase()}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {!item.id && (
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(KINDS) as Kind[]).map((k) => (
              <button type="button" key={k} aria-pressed={v.kind === k} onClick={() => set({ ...v, kind: k })}
                className={v.kind === k ? 'btn-primary' : 'btn-secondary'}>{KINDS[k].label}</button>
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
        <button className="btn-primary w-full" disabled={save.isPending}>{save.isPending && <Spinner />} Save</button>
      </form>
    </Modal>
  )
}

export function ItemList({ items, empty }: { items: Item[]; empty: string }) {
  const { data: subjects } = useSubjects()
  const { save, remove } = useWrite<Item>('planner_items')
  const [editing, setEditing] = useState<Item>()
  const [deleting, setDeleting] = useState<Item>()
  if (!items.length) return <p className="py-4 text-sm text-muted">{empty}</p>
  return (
    <>
      <ul className="divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 py-2.5">
            {i.kind === 'homework' ? (
              <button aria-label={`${i.done ? 'Reopen' : 'Complete'} ${i.title}`} onClick={() => save.mutate({ id: i.id, done: !i.done })}
                className={`grid size-5 shrink-0 place-items-center rounded-md border ${i.done ? 'border-brand bg-brand text-white' : 'border-ink/30'}`}>
                {i.done && <Check className="size-3.5" />}
              </button>
            ) : <span className="mx-1.5 size-2 shrink-0 rounded-full" style={{ background: KINDS[i.kind].color }} />}
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm font-medium ${i.done ? 'text-muted line-through' : ''}`}>{i.title}</p>
              <p className="truncate text-xs text-muted">
                {[KINDS[i.kind].label, subjects?.find((s) => s.id === i.subject_id)?.name, formatDay(i.due_date), i.description].filter(Boolean).join(' · ')}
              </p>
            </div>
            {!i.done && <span className={`shrink-0 text-xs font-semibold ${daysUntil(i.due_date) < 0 ? 'text-red-600' : 'text-muted'}`}>{dueLabel(i.due_date)}</span>}
            <button className="icon-btn size-9" aria-label={`Edit ${i.title}`} onClick={() => setEditing(i)}><Pencil className="size-3.5" /></button>
            <button className="icon-btn size-9" aria-label={`Delete ${i.title}`} onClick={() => setDeleting(i)}><Trash2 className="size-3.5" /></button>
          </li>
        ))}
      </ul>
      {editing && <ItemForm item={editing} onClose={() => setEditing(undefined)} />}
      {deleting && <ConfirmDialog title="Delete this item?" message={deleting.title} onClose={() => setDeleting(undefined)}
        onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(undefined) })} />}
    </>
  )
}
