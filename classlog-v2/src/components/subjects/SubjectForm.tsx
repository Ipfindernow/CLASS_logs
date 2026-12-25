import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Subject } from '../../types'
import { COLORS, ICONS, colorOf } from '../../lib/subjectStyles'
import { useAction } from '../../hooks/queries'
import { createSubject, deleteSubject, updateSubject } from '../../api/data'
import { ConfirmDialog, Modal, Spinner } from '../ui'

export function SubjectForm({ subject, onClose }: { subject?: Subject; onClose: () => void }) {
  const [name, setName] = useState(subject?.name ?? '')
  const [description, setDescription] = useState(subject?.description ?? '')
  const [color, setColor] = useState(subject?.color ?? 'indigo')
  const [icon, setIcon] = useState(subject?.icon ?? 'book')
  const save = useAction(
    () => {
      const input = { name: name.trim(), description: description.trim() || null, color, icon }
      return subject ? updateSubject(subject.id, input) : createSubject(input)
    },
    subject ? 'Subject saved' : 'Subject created',
  )
  const [confirming, setConfirming] = useState(false)
  const remove = useAction(deleteSubject, 'Subject deleted')
  const navigate = useNavigate()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) save.mutate(undefined, { onSuccess: onClose })
  }

  if (confirming && subject)
    return <ConfirmDialog title={`Delete “${subject.name}”?`} busy={remove.isPending}
      message="This permanently deletes the subject, all its lessons and all their photos. This can't be undone."
      onClose={() => setConfirming(false)}
      // mutateAsync still resolves if the refresh unmounts this dialog first
      onConfirm={() => void remove.mutateAsync(subject.id).then(() => { onClose(); navigate('/subjects') }, () => {})} />

  return (
    <Modal title={subject ? 'Edit subject' : 'New subject'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="subject-name">Name</label>
          <input id="subject-name" className="field" value={name} maxLength={80} required autoFocus
            placeholder="e.g. Biology" onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="subject-description">Description <span className="text-muted">(optional)</span></label>
          <textarea id="subject-description" className="field" rows={2} maxLength={1000} value={description}
            onChange={(e) => setDescription(e.target.value)} />
        </div>
        <fieldset>
          <legend className="label">Color</legend>
          <div className="flex flex-wrap gap-1">
            {Object.entries(COLORS).map(([key, c]) => (
              <button type="button" key={key} aria-label={key} aria-pressed={color === key} onClick={() => setColor(key)}
                className="grid size-9 place-items-center rounded-full">
                <span className="grid size-6 place-items-center rounded-full text-white" style={{ background: c.solid }}>
                  {color === key && <Check className="size-4" />}
                </span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">Icon</legend>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-8">
            {Object.entries(ICONS).map(([key, Icon]) => (
              <button type="button" key={key} aria-label={key} aria-pressed={icon === key} onClick={() => setIcon(key)}
                className="grid h-9 place-items-center rounded-lg border border-line"
                style={icon === key ? { background: colorOf(color).soft, color: colorOf(color).ink, borderColor: colorOf(color).solid } : undefined}>
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-between gap-2">
          {subject ? <button type="button" className="btn-ghost -ml-3 text-red-600" onClick={() => setConfirming(true)}>Delete</button> : <span />}
          <button className="btn-primary" disabled={save.isPending || !name.trim()}>
            {save.isPending && <Spinner />} {subject ? 'Save changes' : 'Create subject'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
