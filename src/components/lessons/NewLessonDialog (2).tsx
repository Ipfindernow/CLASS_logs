import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ScanLine, Trash2 } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { publishDraft, saveDraft, sweepDrafts } from '../../api/drafts'
import { deleteImage, deleteLesson, setImageCategory } from '../../api/data'
import { useAction, useImages, useSignedUrls } from '../../hooks/queries'
import { useUploads } from '../../context/UploadContext'
import { errorMessage, today } from '../../lib/format'
import { Modal, Spinner } from '../ui'
import { Uploader } from '../photos/Uploader'
import { ScanPanel } from '../scanner/QRScannerModal'
import { ImageCategorySelector } from '../scanner/ImageCategorySelector'

export function NewLessonDialog({ subjectId, onClose }: { subjectId: string; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(today())
  const [description, setDescription] = useState('')
  const [draft, setDraft] = useState<string>()
  const [scanning, setScanning] = useState(false)
  const [working, setWorking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [temp] = useState(() => `new-${crypto.randomUUID()}`)
  const { items, start, remove } = useUploads()
  const scanned = useImages(draft ?? '')
  const list = draft ? scanned.data ?? [] : []
  const { data: urls } = useSignedUrls(list.map((i) => i.storage_path))
  const recategorize = useAction(setImageCategory)
  const removeImage = useAction(deleteImage)
  const client = useQueryClient()
  const navigate = useNavigate()
  const published = useRef(false)

  const staged = items.filter((i) => i.lessonId === temp)
  const sending = draft ? items.filter((i) => i.lessonId === draft) : []
  const failed = sending.some((i) => i.status === 'error')
  useEffect(() => { void sweepDrafts().catch(() => {}) }, [])

  const ensure = async () => {
    const lesson = await saveDraft(subjectId, { title: title.trim(), lesson_date: date, description: description.trim() || null }, draft)
    setDraft(lesson.id)
    return lesson.id
  }
  const attempt = async (fn: () => Promise<void>) => {
    setWorking(true)
    try { await fn() } catch (e) { toast.error(errorMessage(e)); setSaving(false) }
    setWorking(false)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || saving) return
    void attempt(async () => {
      const id = await ensure()
      start(temp, Math.max(-1, ...list.map((i) => i.display_order)) + 1, { id, subject_id: subjectId })
      setSaving(true)
    })
  }

  // Publish only once every picked page has uploaded
  useEffect(() => {
    if (!saving || !draft || sending.length || staged.length || published.current) return
    published.current = true
    publishDraft(draft).then(async () => {
      await Promise.all(['subjects', 'lessons', 'images'].map((key) => client.invalidateQueries({ queryKey: [key] })))
      toast.success('Lesson created')
      onClose()
      navigate(`/lessons/${draft}`)
    }, (e) => { published.current = false; setSaving(false); toast.error(errorMessage(e)) })
  }, [saving, draft, sending.length, staged.length, client, onClose, navigate])

  const cancel = () => {
    if (working || (saving && !failed)) return
    for (const item of [...staged, ...sending]) remove(item.id)
    if (draft) void deleteLesson(draft).catch(() => {})
    onClose()
  }

  return (
    <>
      <Modal title="New lesson" onClose={cancel}>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="new-title">Title</label>
            <input id="new-title" className="field" required autoFocus maxLength={120} value={title} placeholder="e.g. Cell division" onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="new-date">Lesson date</label>
            <input id="new-date" type="date" className="field" required value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="new-description">Description <span className="text-muted">(optional)</span></label>
            <textarea id="new-description" className="field" rows={2} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <p className="label">Add lesson pages</p>
            <Uploader lesson={{ id: saving && draft ? draft : temp, subject_id: subjectId }} nextOrder={0} draft />
            <button type="button" className="btn-secondary mt-2 w-full" disabled={working || saving}
              onClick={() => void attempt(async () => { await ensure(); setScanning(true) })}>
              <ScanLine className="size-4" /> Scan with phone
            </button>
            {list.length > 0 && (
              <ul className="mt-2 grid grid-cols-3 gap-2">
                {list.map((image, i) => (
                  <li key={image.id}>
                    <img src={urls?.[image.storage_path]} alt={`Scanned page ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />
                    <div className="mt-1 flex items-center">
                      <ImageCategorySelector value={image.category} onChange={(category) => recategorize.mutate({ id: image.id, category })} />
                      <button type="button" className="icon-btn size-9" aria-label={`Remove scanned page ${i + 1}`} onClick={() => removeImage.mutate(image.id)}><Trash2 className="size-4" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button className="btn-primary w-full" disabled={working || saving || !title.trim()}>
            {(working || saving) && <Spinner />} {saving ? failed ? 'Retry the failed pages above' : 'Uploading pages…' : 'Create lesson'}
          </button>
        </form>
      </Modal>
      {scanning && draft && <ScanPanel lessonId={draft} subject="New lesson" title={title || 'Untitled lesson'} doneLabel="Continue" onClose={() => setScanning(false)} />}
    </>
  )
}
