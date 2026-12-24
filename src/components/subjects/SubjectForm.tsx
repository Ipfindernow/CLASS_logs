import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import type { Subject } from '../../types'
import { COLORS, ICONS, colorOf } from '../../lib/subjectStyles'
import { useAction } from '../../hooks/queries'
import { createSubject, updateSubject } from '../../api/data'
import { Modal, Spinner } from '../ui'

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
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) save.mutate(undefined, { onSuccess: onClose })
  }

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
                className="grid size-10 place-items-center rounded-full">
                <span className="grid size-8 place-items-center rounded-full text-white" style={{ background: c.solid }}>
                  {color === key && <Check className="size-4" />}
                </span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">Icon</legend>
          <div className="grid grid-cols-5 gap-1.5">
            {Object.entries(ICONS).map(([key, Icon]) => (
              <button type="button" key={key} aria-label={key} aria-pressed={icon === key} onClick={() => setIcon(key)}
                className="grid h-11 place-items-center rounded-xl border border-line"
                style={icon === key ? { background: colorOf(color).soft, color: colorOf(color).ink, borderColor: colorOf(color).solid } : undefined}>
                <Icon className="size-5" />
              </button>
            ))}
          </div>
        </fieldset>
        <button className="btn-primary w-full" disabled={save.isPending || !name.trim()}>
          {save.isPending && <Spinner />} {subject ? 'Save changes' : 'Create subject'}
        </button>
      </form>
    </Modal>
  )
}
