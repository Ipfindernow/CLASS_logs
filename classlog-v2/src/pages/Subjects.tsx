import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSubjects } from '../hooks/queries'
import { EmptyState, LoadError, PageHeader, Skeletons } from '../components/ui'
import { SubjectCard } from '../components/subjects/SubjectCard'
import { SubjectForm } from '../components/subjects/SubjectForm'

export function Subjects() {
  const { data, isPending, isError, refetch } = useSubjects()
  const [creating, setCreating] = useState(false)
  return (
    <>
      <PageHeader title="My Subjects">
        <Link to="/recent" className="btn-ghost">Recent lessons</Link>
        <button className="btn-primary" onClick={() => setCreating(true)}><Plus className="size-4" /> New subject</button>
      </PageHeader>
      {isError ? <LoadError onRetry={() => refetch()} />
        : !isPending && !data.length ? <EmptyState title="No subjects yet" text="Each subject gets its own notebook. Create your first one." />
        : (
          <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {isPending ? <Skeletons className="mb-2 h-14" /> : data.map((s) => <SubjectCard key={s.id} subject={s} />)}
          </div>
        )}
      {creating && <SubjectForm onClose={() => setCreating(false)} />}
    </>
  )
}
