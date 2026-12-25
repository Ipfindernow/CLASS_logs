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
  const groups = [
    ['Overdue', all.filter((i) => !i.done && i.due_date < today()), 'Nothing overdue.'],
    ['Up next', all.filter((i) => !i.done && i.due_date >= today()), 'No homework due. Add one when you get it.'],
    ['Completed', all.filter((i) => i.done).reverse(), 'Finished work appears here.'],
  ] as const
  return (
    <>
      <PageHeader title="Homework" subtitle="What to finish next.">
        <button className="btn-primary" onClick={() => setAdding(true)}><Plus className="size-4" /> Add homework</button>
      </PageHeader>
      <select className="field mb-4 sm:w-56" aria-label="Filter by subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
        <option value="">All subjects</option>
        {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {isError ? <LoadError onRetry={() => refetch()} /> : isPending ? <Skeletons /> : (
        <div className="space-y-4">
          {groups.map(([title, items, empty]) => (
            <section key={title} className="card px-4 py-3"><h2 className="text-base font-semibold">{title}</h2><ItemList items={items} empty={empty} /></section>
          ))}
        </div>
      )}
      {adding && <ItemForm item={{ kind: 'homework' }} onClose={() => setAdding(false)} />}
    </>
  )
}
