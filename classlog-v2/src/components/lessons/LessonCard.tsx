import { Link } from 'react-router-dom'
import { NotebookText } from 'lucide-react'
import type { LessonSummary } from '../../types'
import { colorOf } from '../../lib/subjectStyles'
import { formatDay, plural } from '../../lib/format'

export function LessonCard({ lesson, coverUrl, showSubject }: {
  lesson: LessonSummary; coverUrl?: string; showSubject?: boolean
}) {
  const color = colorOf(lesson.subject.color)
  return (
    <Link to={`/lessons/${lesson.id}`} className="flex min-h-16 min-w-0 items-center gap-3 py-2 hover:bg-ink/5">
      <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg" style={{ background: color.soft, color: color.ink }}>
        {coverUrl ? <img src={coverUrl} alt="" loading="lazy" className="size-full object-cover" /> : <NotebookText className="size-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[13px] font-medium">{lesson.title}</h3>
        <p className="truncate text-xs text-muted">
          {showSubject ? `${lesson.subject.name} · ` : ''}{formatDay(lesson.lesson_date)} · {plural(lesson.image_count, 'photo')}
        </p>
      </div>
    </Link>
  )
}
