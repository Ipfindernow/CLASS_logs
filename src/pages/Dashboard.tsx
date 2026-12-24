import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LibraryBig, NotebookPen, Plus } from 'lucide-react'
import { useRecentLessons, useSignedUrls, useSubjects } from '../hooks/queries'
import { EmptyState, LoadError, Skeletons } from '../components/ui'
import { SubjectCard } from '../components/subjects/SubjectCard'
import { SubjectForm } from '../components/subjects/SubjectForm'
import { LessonCard } from '../components/lessons/LessonCard'
import { plural } from '../lib/format'

const greeting = () => {
  const h = new Date().getHours()
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const SectionTitle = ({ children, to }: { children: string; to?: string }) => (
  <div className="mb-4 flex items-baseline justify-between">
    <h2 className="text-xl font-medium">{children}</h2>
    {to && <Link to={to} className="text-sm font-semibold text-brand hover:underline">See all</Link>}
  </div>
)

export function Dashboard() {
  const subjects = useSubjects()
  const lessons = useRecentLessons(4)
  const { data: urls } = useSignedUrls((lessons.data ?? []).flatMap((l) => (l.cover_path ? [l.cover_path] : [])))
  const [creating, setCreating] = useState(false)
  const all = subjects.data ?? []
  const opened = all.filter((s) => s.last_opened_at)
    .sort((a, b) => b.last_opened_at!.localeCompare(a.last_opened_at!)).slice(0, 4)
  const lessonCount = all.reduce((n, s) => n + s.lesson_count, 0)

  const today = new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <>
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="eyebrow">{today}</p>
          <h1 className="mt-2 text-4xl font-medium sm:text-5xl">{greeting()}.</h1>
          {all.length > 0 && <p className="mt-2 text-muted">{plural(all.length, 'notebook')}, {plural(lessonCount, 'lesson')}.</p>}
        </div>
        <button className="btn-primary" onClick={() => setCreating(true)}><Plus className="size-4" /> New subject</button>
      </header>

      {subjects.isError ? <LoadError onRetry={() => subjects.refetch()} />
        : subjects.isPending ? <div className="grid grid-cols-2 gap-5 md:grid-cols-4"><Skeletons count={4} className="h-64" /></div>
        : !all.length ? (
          <EmptyState icon={LibraryBig} title="Your shelf is empty" text="Create your first subject, such as Math or History, to start filling your schoolbook.">
            <button className="btn-primary" onClick={() => setCreating(true)}><Plus className="size-4" /> Create a subject</button>
          </EmptyState>
        ) : (
          <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <section>
              <SectionTitle to="/subjects">Your shelf</SectionTitle>
              <div className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 2xl:grid-cols-4">
                {[...opened, ...all.filter((s) => !s.last_opened_at || !opened.includes(s))].map((s) => <SubjectCard key={s.id} subject={s} />)}
              </div>
            </section>
            <section>
              <SectionTitle to="/recent">Latest pages</SectionTitle>
              <div className="space-y-2">
                {lessons.isError ? <LoadError onRetry={() => lessons.refetch()} />
                  : lessons.isPending ? <Skeletons count={3} className="h-24" />
                  : lessons.data.length ? lessons.data.map((l) => <LessonCard key={l.id} lesson={l} showSubject coverUrl={l.cover_path ? urls?.[l.cover_path] : undefined} />)
                  : <EmptyState icon={NotebookPen} title="No lessons yet" text="Open a subject and add your first lesson." />}
              </div>
            </section>
          </div>
        )}
      {creating && <SubjectForm onClose={() => setCreating(false)} />}
    </>
  )
}
