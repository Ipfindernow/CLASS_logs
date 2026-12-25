import { useState } from 'react'
import { LibraryBig, Plus } from 'lucide-react'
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
        <button className="btn-primary" onClick={() => setCreating(true)}><Plus className="size-4" /> New subject</button>
      </PageHeader>
      {isError ? <LoadError onRetry={() => refetch()} />
        : !isPending && !data.length ? <EmptyState icon={LibraryBig} title="No subjects yet" text="Each subject gets its own notebook. Create your first one." />
        : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
            {isPending ? <Skeletons className="h-52" /> : data.map((s) => <SubjectCard key={s.id} subject={s} />)}
          </div>
        )}
      {creating && <SubjectForm onClose={() => setCreating(false)} />}
    </>
  )
}
