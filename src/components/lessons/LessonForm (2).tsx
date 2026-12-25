import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Lesson } from '../../types'
import { today } from '../../lib/format'
import { useAction } from '../../hooks/queries'
import { createLesson, updateLesson } from '../../api/data'
import { Modal, Spinner } from '../ui'

export function LessonForm({ subjectId, lesson, onClose }: { subjectId: string; lesson?: Lesson; onClose: () => void }) {
  const [title, setTitle] = useState(lesson?.title ?? '')
  const [date, setDate] = useState(lesson?.lesson_date ?? today())
  const [description, setDescription] = useState(lesson?.description ?? '')
  const navigate = useNavigate()
  const save = useAction(
    () => {
      const input = { title: title.trim(), lesson_date: date, description: description.trim() || null }
      return lesson ? updateLesson(lesson.id, input) : createLesson(subjectId, input)
    },
    lesson ? 'Lesson saved' : 'Lesson created',
  )
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !date) return
    save.mutate(undefined, {
      onSuccess: (saved) => {
        onClose()
        if (!lesson) navigate(`/lessons/${saved.id}`) // straight to adding photos
      },
    })
  }

  return (
    <Modal title={lesson ? 'Edit lesson' : 'New lesson'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="lesson-title">Title</label>
          <input id="lesson-title" className="field" required autoFocus maxLength={120} value={title}
            placeholder="e.g. Cell division" onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="lesson-date">Lesson date</label>
          <input id="lesson-date" type="date" className="field" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="lesson-description">Description <span className="text-muted">(optional)</span></label>
          <textarea id="lesson-description" className="field" rows={3} maxLength={5000} value={description}
            onChange={(e) => setDescription(e.target.value)} />
        </div>
        <button className="btn-primary w-full" disabled={save.isPending || !title.trim()}>
          {save.isPending && <Spinner />} {lesson ? 'Save changes' : 'Create lesson'}
        </button>
      </form>
    </Modal>
  )
}
