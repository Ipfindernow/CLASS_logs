import { Link } from 'react-router-dom'
import type { SubjectWithCount } from '../../types'
import { colorOf, iconOf } from '../../lib/subjectStyles'
import { plural } from '../../lib/format'

export function SubjectCard({ subject }: { subject: SubjectWithCount }) {
  const color = colorOf(subject.color)
  const Icon = iconOf(subject.icon)
  return (
    <Link to={`/subjects/${subject.id}`} className="flex min-h-14 min-w-0 items-center gap-3 border-t border-line hover:bg-ink/5">
      <Icon className="size-4 shrink-0" style={{ color: color.solid }} />
      <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{subject.name}</span>
      <span className="shrink-0 text-xs text-muted">{plural(subject.lesson_count, 'lesson')}</span>
    </Link>
  )
}
