import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useItems } from '../api/planner'
import { today } from '../lib/format'
import { LoadError, PageHeader, Skeletons } from '../components/ui'
import { useSubjects } from '../hooks/queries'
import { ItemForm, ItemList } from '../components/planner/Items'

export function HomeworkPage() {
  const { data, isError, isPending, refetch } = useItems()
  const [adding, setAdding] = useState(false)
  const { data: subjects = [] } = useSubjects()
  const [subject, setSubject] = useState('')
  const all = (data ?? []).filter((i) => i.kind === 'homework' && (!subject || i.subject_id === subject))
  const overdue = all.filter((i) => !i.done && i.due_date < today())
  const next = all.filter((i) => !i.done && i.due_date >= today())
  const done = all.filter((i) => i.done).reverse()
  return (
    <>
      <PageHeader title="Homework">
        <select className="field w-auto" aria-label="Filter by subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button className="btn-primary" onClick={() => setAdding(true)}><Plus className="size-4" /> Add homework</button>
      </PageHeader>
      {isError ? <LoadError onRetry={() => refetch()} /> : isPending ? <Skeletons className="mb-3 h-14" /> : (
        <div className="max-w-2xl space-y-8">
          {overdue.length > 0 && <section><h2 className="section-title mb-2 text-red-600">Overdue</h2><ItemList items={overdue} empty="" /></section>}
          <section><h2 className="section-title mb-2">Up next</h2><ItemList items={next} empty="No homework due." /></section>
          {done.length > 0 && (
            <details>
              <summary className="section-title mb-2 cursor-pointer text-muted">Completed ({done.length})</summary>
              <ItemList items={done} empty="" />
            </details>
          )}
        </div>
      )}
      {adding && <ItemForm item={{ kind: 'homework' }} onClose={() => setAdding(false)} />}
    </>
  )
}
