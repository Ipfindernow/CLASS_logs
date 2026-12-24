import { useDeferredValue } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Clock, Search, SearchX } from 'lucide-react'
import { useLessonSearch, useRecentLessons, useSubjects } from '../hooks/queries'
import { EmptyState, LoadError, PageHeader, Skeletons } from '../components/ui'
import { LessonList } from '../components/lessons/LessonList'
import { SubjectCard } from '../components/subjects/SubjectCard'

export function Recent() {
  const { data, isPending, isError, refetch } = useRecentLessons(30)
  return (
    <>
      <PageHeader title="Recently Added" subtitle="Your newest lessons across all subjects." />
      {isError ? <LoadError onRetry={() => refetch()} />
        : isPending ? <Skeletons className="mb-3 h-28" />
        : data.length ? <LessonList lessons={data} showSubject />
        : <EmptyState icon={Clock} title="Nothing here yet" text="Lessons you add will show up here." />}
    </>
  )
}

export function SearchResults() {
  const [params] = useSearchParams()
  const term = useDeferredValue((params.get('q') ?? '').trim())
  const subjects = useSubjects()
  const lessons = useLessonSearch(term)

  if (!term) return <EmptyState icon={Search} title="Search your schoolbook" text="Type a subject or lesson name in the search bar." />
  if (subjects.isError || lessons.isError)
    return <LoadError onRetry={() => { void subjects.refetch(); void lessons.refetch() }} />

  const found = (subjects.data ?? []).filter((s) => s.name.toLowerCase().includes(term.toLowerCase()))
  const results = lessons.data ?? []
  return (
    <>
      <PageHeader title={`Results for “${term}”`} />
      {lessons.isPending || subjects.isPending ? <Skeletons className="mb-3 h-28" /> : (
        <>
          {found.length > 0 && (
            <>
              <h2 className="mb-3 text-xl font-semibold">Subjects</h2>
              <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{found.map((s) => <SubjectCard key={s.id} subject={s} />)}</div>
            </>
          )}
          {results.length > 0 && (
            <>
              <h2 className="mb-3 text-xl font-semibold">Lessons</h2>
              <LessonList lessons={results} showSubject />
            </>
          )}
          {!found.length && !results.length && <EmptyState icon={SearchX} title="No matches" text="Try a shorter or different word." />}
        </>
      )}
    </>
  )
}
