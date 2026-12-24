import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import type { SubjectWithCount } from '../../types'
import { colorOf, iconOf } from '../../lib/subjectStyles'
import { plural, timeAgo } from '../../lib/format'
import { useAction } from '../../hooks/queries'
import { deleteSubject } from '../../api/data'
import { ConfirmDialog } from '../ui'
import { SubjectForm } from './SubjectForm'

export function SubjectCard({ subject }: { subject: SubjectWithCount }) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const remove = useAction(deleteSubject, 'Subject deleted')
  const color = colorOf(subject.color)
  const Icon = iconOf(subject.icon)

  return (
    <article className="group min-w-0 animate-rise">
      <Link to={`/subjects/${subject.id}`} aria-label={`Open ${subject.name}`}
        className="relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-r-2xl rounded-l-md p-4 pl-7 shadow-card transition duration-300 ease-soft group-hover:-translate-y-1 group-hover:shadow-lift"
        style={{ background: color.soft, color: color.ink }}>
        <span className="absolute inset-y-0 left-0 w-3" style={{ background: color.solid }} />
        <span className="absolute inset-y-0 left-3 w-px bg-white/80" />
        <Icon className="size-6" strokeWidth={1.5} />
        <h3 className="line-clamp-4 text-2xl font-medium break-words">{subject.name}</h3>
      </Link>
      <div className="mt-2 flex items-center justify-between gap-1">
        <p className="min-w-0 text-xs text-muted"><span className="block font-semibold text-ink">{plural(subject.lesson_count, 'lesson')}</span><span className="block truncate">{timeAgo(subject.updated_at)}</span></p>
        <div className="flex shrink-0">
          <button className="icon-btn size-9" onClick={() => setDialog('edit')} aria-label={`Edit ${subject.name}`}><Pencil className="size-3.5" /></button>
          <button className="icon-btn size-9 hover:text-red-600" onClick={() => setDialog('delete')} aria-label={`Delete ${subject.name}`}><Trash2 className="size-3.5" /></button>
        </div>
      </div>

      {dialog === 'edit' && <SubjectForm subject={subject} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <ConfirmDialog title={`Delete “${subject.name}”?`} busy={remove.isPending}
          message={`This permanently deletes the subject, its ${plural(subject.lesson_count, 'lesson')} and all their photos. This can't be undone.`}
          onClose={() => setDialog(null)}
          onConfirm={() => remove.mutate(subject.id, { onSuccess: () => setDialog(null) })} />
      )}
    </article>
  )
}
