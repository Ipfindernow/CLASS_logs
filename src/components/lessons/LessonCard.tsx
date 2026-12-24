import { Link } from 'react-router-dom'
import { Images, NotebookText } from 'lucide-react'
import type { LessonSummary } from '../../types'
import { colorOf } from '../../lib/subjectStyles'
import { formatDay, plural } from '../../lib/format'

export function LessonCard({ lesson, coverUrl, showSubject }: {
  lesson: LessonSummary; coverUrl?: string; showSubject?: boolean
}) {
  const color = colorOf(lesson.subject.color)
  return (
    <Link to={`/lessons/${lesson.id}`} className="card flex min-w-0 animate-rise gap-4 p-3 transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="grid h-24 w-18 shrink-0 place-items-center overflow-hidden rounded-md border border-line"
        style={{ background: color.soft, color: color.ink }}>
        {coverUrl ? <img src={coverUrl} alt="" loading="lazy" className="size-full object-cover" /> : <NotebookText className="size-7" />}
      </div>
      <div className="min-w-0 flex-1 py-1">
        {showSubject && <p className="truncate text-xs font-semibold" style={{ color: color.ink }}>{lesson.subject.name}</p>}
        <h3 className="line-clamp-2 text-base font-semibold break-words">{lesson.title}</h3>
        {lesson.description && !showSubject && <p className="line-clamp-1 text-sm break-words text-muted">{lesson.description}</p>}
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted">
          <span>{formatDay(lesson.lesson_date)}</span>
          <span className="inline-flex items-center gap-1"><Images className="size-3.5" />{plural(lesson.image_count, 'photo')}</span>
        </p>
      </div>
    </Link>
  )
}
