import { useState, type FormEvent } from 'react'
import { NotebookPen, Pencil, Pin, Plus, Trash2 } from 'lucide-react'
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
      <PageHeader title="Notes" subtitle="Your personal notebook.">
        <button className="btn-primary" onClick={() => setDraft({ category })}><Plus className="size-4" /> New note</button>
      </PageHeader>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input type="search" className="field flex-1" placeholder="Search notes" aria-label="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="field sm:w-48" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {isError ? <LoadError onRetry={() => refetch()} /> : isPending ? <Skeletons /> : !shown.length
        ? <EmptyState icon={NotebookPen} title={data.length ? 'No matching notes' : 'No notes yet'} text="Write down anything you want to remember." />
        : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((n) => (
              <article key={n.id} className={`card flex min-w-0 flex-col p-4 ${n.pinned ? 'ring-1 ring-brand/30' : ''}`}>
                <h2 className="text-base font-semibold break-words">{n.title}</h2>
                <p className="mt-1 line-clamp-6 flex-1 text-sm break-words whitespace-pre-line text-muted">{n.body}</p>
                <div className="mt-3 flex items-center"><span className="eyebrow mr-auto truncate">{n.category}</span>
                  <button className={`icon-btn size-9 ${n.pinned ? 'text-brand' : ''}`} aria-label={n.pinned ? 'Unpin' : 'Pin'} onClick={() => save.mutate({ id: n.id, pinned: !n.pinned })}><Pin className="size-3.5" /></button>
                  <button className="icon-btn size-9" aria-label="Edit note" onClick={() => setDraft(n)}><Pencil className="size-3.5" /></button>
                  <button className="icon-btn size-9" aria-label="Delete note" onClick={() => setDeleting(n)}><Trash2 className="size-3.5" /></button>
                </div>
              </article>
            ))}
          </div>
        )}
      {draft && (
        <Modal title={draft.id ? 'Edit note' : 'New note'} onClose={() => setDraft(undefined)}>
          <form onSubmit={submit} className="space-y-3">
            <label className="label">Title<input className="field" required autoFocus maxLength={120} value={draft.title ?? ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className="label">Description<textarea className="field" rows={6} value={draft.body ?? ''} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></label>
            <label className="label">Category<input className="field" list="note-categories" maxLength={40} value={draft.category ?? ''} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></label>
            <datalist id="note-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            <button className="btn-primary w-full" disabled={save.isPending}>{save.isPending && <Spinner />} Save note</button>
          </form>
        </Modal>
      )}
      {deleting && <ConfirmDialog title="Delete this note?" message={deleting.title} onClose={() => setDeleting(undefined)}
        onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(undefined) })} />}
    </>
  )
}
