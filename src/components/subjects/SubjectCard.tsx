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
    <>
    <article className="card flex h-[4.5rem] min-w-0 items-center gap-1 pr-1 pl-3 transition hover:shadow-lift">
      <Link to={`/subjects/${subject.id}`} aria-label={`Open ${subject.name}`} className="flex h-full min-w-0 flex-1 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: color.soft, color: color.ink }}><Icon className="size-4" /></span>
        <span className="min-w-0">
          <h3 className="truncate text-sm">{subject.name}</h3>
          <span className="block truncate text-xs text-muted">{plural(subject.lesson_count, 'lesson')} · {timeAgo(subject.updated_at)}</span>
        </span>
      </Link>
      <button className="icon-btn size-8" onClick={() => setDialog('edit')} aria-label={`Edit ${subject.name}`}><Pencil className="size-3.5" /></button>
      <button className="icon-btn size-8" onClick={() => setDialog('delete')} aria-label={`Delete ${subject.name}`}><Trash2 className="size-3.5" /></button>
    </article>
      {dialog === 'edit' && <SubjectForm subject={subject} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <ConfirmDialog title={`Delete “${subject.name}”?`} busy={remove.isPending}
          message={`This permanently deletes the subject, its ${plural(subject.lesson_count, 'lesson')} and all their photos. This can't be undone.`}
          onClose={() => setDialog(null)}
          onConfirm={() => remove.mutate(subject.id, { onSuccess: () => setDialog(null) })} />
      )}
    </>
  )
}
