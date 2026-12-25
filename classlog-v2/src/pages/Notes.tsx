import { useState, type FormEvent } from 'react'
import { Pin, Plus } from 'lucide-react'
import { useNotes, useWrite, type Note } from '../api/planner'
import { ConfirmDialog, EmptyState, LoadError, Modal, PageHeader, Skeletons, Spinner } from '../components/ui'

export function NotesPage() {
  const { data = [], isError, isPending, refetch } = useNotes()
  const { save, remove } = useWrite<Note>('notes')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [draft, setDraft] = useState<Partial<Note>>()
  const [deleting, setDeleting] = useState<Note>()
  const categories = [...new Set(data.map((n) => n.category).filter(Boolean))].sort()
  const shown = [...data].reverse()
    .filter((n) => (!category || n.category === category) && `${n.title} ${n.body}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (draft?.title?.trim()) save.mutate({ ...draft, title: draft.title.trim(), category: draft.category?.trim() ?? '' }, { onSuccess: () => setDraft(undefined) })
  }

  return (
    <>
      <PageHeader title="Notes">
        <button className="btn-primary" onClick={() => setDraft({ category })}><Plus className="size-4" /> New note</button>
      </PageHeader>
      <div className="max-w-2xl">
      {data.length > 0 && (
        <div className="mb-4 flex gap-2">
          <input type="search" className="field flex-1" placeholder="Search notes" aria-label="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} />
          {categories.length > 0 && (
            <select className="field w-40" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </div>
      )}
      {isError ? <LoadError onRetry={() => refetch()} /> : isPending ? <Skeletons className="mb-3 h-14" /> : !shown.length
        ? <EmptyState title={data.length ? 'No matching notes' : 'No notes yet'} text="Write down anything you want to remember." />
        : (
          <ul className="rows">
            {shown.map((n) => (
              <li key={n.id} className="flex items-start gap-2 py-1">
                <button className="min-w-0 flex-1 py-2 text-left" onClick={() => setDraft(n)}>
                  <span className="block truncate text-[13px] font-medium">{n.title}</span>
                  {n.body && <span className="line-clamp-2 text-xs break-words text-muted">{n.body}</span>}
                  {n.category && <span className="mt-1 block text-[11px] text-muted/80">{n.category}</span>}
                </button>
                <button className={`icon-btn mt-1 ${n.pinned ? 'text-brand' : ''}`} aria-label={n.pinned ? 'Unpin' : 'Pin'} onClick={() => save.mutate({ id: n.id, pinned: !n.pinned })}>
                  <Pin className={`size-3.5 ${n.pinned ? 'fill-current' : ''}`} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {draft && !deleting && (
        <Modal title={draft.id ? 'Edit note' : 'New note'} onClose={() => setDraft(undefined)}>
          <form onSubmit={submit} className="space-y-3">
            <label className="label">Title<input className="field" required autoFocus maxLength={120} value={draft.title ?? ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className="label">Description<textarea className="field" rows={6} value={draft.body ?? ''} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></label>
            <label className="label">Category<input className="field" list="note-categories" maxLength={40} value={draft.category ?? ''} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></label>
            <datalist id="note-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            <div className="flex justify-between gap-2 pt-1">
              {draft.id ? <button type="button" className="btn-ghost -ml-3 text-red-600" onClick={() => setDeleting(draft as Note)}>Delete</button> : <span />}
              <button className="btn-primary" disabled={save.isPending}>{save.isPending && <Spinner />} Save</button>
            </div>
          </form>
        </Modal>
      )}
      {deleting && <ConfirmDialog title="Delete this note?" message={deleting.title} onClose={() => setDeleting(undefined)}
        onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => { setDeleting(undefined); setDraft(undefined) } })} />}
    </>
  )
}
