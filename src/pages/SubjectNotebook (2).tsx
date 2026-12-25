import { NewLessonDialog } from '../components/lessons/NewLessonDialog'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Plus } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useLessons, useSubject } from '../hooks/queries'
import { markSubjectOpened } from '../api/data'
import { colorOf, iconOf } from '../lib/subjectStyles'
import { EmptyState, LoadError, Skeletons } from '../components/ui'
import { LessonList } from '../components/lessons/LessonList'
import { SubjectForm } from '../components/subjects/SubjectForm'
import type { LessonSummary } from '../types'
import { NotFound } from './NotFound'

type Sort = 'newest' | 'oldest' | 'az'
const byDate = (a: LessonSummary, b: LessonSummary) =>
  a.lesson_date.localeCompare(b.lesson_date) || a.created_at.localeCompare(b.created_at)
const SORTS: Record<Sort, (a: LessonSummary, b: LessonSummary) => number> = {
  newest: (a, b) => byDate(b, a),
  oldest: byDate,
  az: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }),
}

export function SubjectNotebook() {
  const { id = '' } = useParams()
  const subject = useSubject(id)
  const lessons = useLessons(id)
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('newest')
  const [dialog, setDialog] = useState<'lesson' | 'subject' | null>(null)

  useEffect(() => {
    markSubjectOpened(id)
      .then(() => client.invalidateQueries({ queryKey: ['subjects'] }))
      .catch(() => {}) // only affects the "recently opened" list
  }, [id, client])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (lessons.data ?? [])
      .filter((l) => !q || `${l.title} ${l.description ?? ''}`.toLowerCase().includes(q))
      .sort(SORTS[sort])
  }, [lessons.data, query, sort])

  if (subject.isError) return <LoadError onRetry={() => subject.refetch()} />
  if (subject.isPending) return <div className="space-y-3"><Skeletons className="h-16" /></div>
  if (!subject.data) return <NotFound what="subject" />

  const s = subject.data
  const color = colorOf(s.color)
  const Icon = iconOf(s.icon)

  return (
    <>
      <Link to="/subjects" className="btn-ghost text-brand -ml-3 mb-2"><ArrowLeft className="size-4" /> My Subjects</Link>
      <header className="mb-6 flex flex-wrap items-center gap-3">
        <Icon className="size-5 shrink-0" style={{ color: color.solid }} />
        <div className="mr-auto min-w-0">
          <h1 className="text-xl break-words">{s.name}</h1>
          {s.description && <p className="text-[13px] break-words whitespace-pre-line text-muted">{s.description}</p>}
        </div>
        <button className="btn-ghost" onClick={() => setDialog('subject')}>Edit</button>
        <button className="btn-primary" onClick={() => setDialog('lesson')}><Plus className="size-4" /> New lesson</button>
      </header>
      <section className="max-w-2xl">
        {!!lessons.data?.length && (
          <div className="mb-4 flex gap-2">
            <input type="search" className="field flex-1" placeholder="Search lessons" aria-label="Search lessons in this subject" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select className="field w-40" aria-label="Sort lessons" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="az">Alphabetical</option>
            </select>
          </div>
        )}
        {lessons.isError ? <LoadError onRetry={() => lessons.refetch()} />
          : lessons.isPending ? <Skeletons className="mb-3 h-16" />
          : visible.length ? <LessonList lessons={visible} />
          : query ? <EmptyState title="No matching lessons" text="Try a different word." />
          : <EmptyState title="No lessons yet" text="Add a lesson, then photograph your notes into it." />}
      </section>

      {dialog === 'lesson' && <NewLessonDialog subjectId={id} onClose={() => setDialog(null)} />}
      {dialog === 'subject' && <SubjectForm subject={s} onClose={() => setDialog(null)} />}
    </>
  )
}
