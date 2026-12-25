import { NewLessonDialog } from '../components/lessons/NewLessonDialog'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, NotebookPen, Pencil, Plus, Search, SearchX } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useLessons, useSubject } from '../hooks/queries'
import { markSubjectOpened } from '../api/data'
import { colorOf, iconOf } from '../lib/subjectStyles'
import { plural } from '../lib/format'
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
  if (subject.isPending) return <div className="space-y-3"><Skeletons count={1} className="h-36" /><Skeletons className="h-28" /></div>
  if (!subject.data) return <NotFound what="subject" />

  const s = subject.data
  const color = colorOf(s.color)
  const Icon = iconOf(s.icon)

  return (
    <>
      <Link to="/subjects" className="btn-ghost -ml-3 mb-4"><ArrowLeft className="size-4" /> My Subjects</Link>
      <div className="grid items-start gap-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
        <header className="relative overflow-hidden rounded-r-3xl rounded-l-lg p-6 pl-8 shadow-lift lg:sticky lg:top-24 lg:min-h-[26rem]" style={{ background: color.soft, color: color.ink }}>
          <span className="absolute inset-y-0 left-0 w-3" style={{ background: color.solid }} />
          <Icon className="size-8" strokeWidth={1.4} />
          <h1 className="mt-8 text-4xl font-medium break-words lg:mt-20">{s.name}</h1>
          {s.description && <p className="mt-3 text-sm break-words whitespace-pre-line text-ink/75">{s.description}</p>}
          <p className="eyebrow mt-4">{plural(s.lesson_count, 'lesson')}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => setDialog('lesson')}><Plus className="size-4" /> New lesson</button>
            <button className="btn-secondary" onClick={() => setDialog('subject')}><Pencil className="size-4" /> Edit</button>
          </div>
        </header>
        <section className="min-w-0">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
              <input type="search" className="field pl-10" placeholder="Search lessons" aria-label="Search lessons in this subject" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <select className="field sm:w-44" aria-label="Sort lessons" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="az">Alphabetical</option>
            </select>
          </div>

      {lessons.isError ? <LoadError onRetry={() => lessons.refetch()} />
        : lessons.isPending ? <Skeletons className="mb-3 h-28" />
        : visible.length ? <LessonList lessons={visible} />
        : query ? <EmptyState icon={SearchX} title="No matching lessons" text="Try a different word." />
        : (
          <EmptyState icon={NotebookPen} title="This notebook is blank" text="Add a lesson, then photograph your notes into it.">
            <button className="btn-primary" onClick={() => setDialog('lesson')}><Plus className="size-4" /> Add first lesson</button>
          </EmptyState>
        )}
        </section>
      </div>

      {dialog === 'lesson' && <NewLessonDialog subjectId={id} onClose={() => setDialog(null)} />}
      {dialog === 'subject' && <SubjectForm subject={s} onClose={() => setDialog(null)} />}
    </>
  )
}
