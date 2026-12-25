import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAction, useImages, useLesson, useSignedUrls } from '../hooks/queries'
import { deleteImage, deleteLesson, reorderImages } from '../api/data'
import { errorMessage, formatDay } from '../lib/format'
import { ConfirmDialog, LoadError, Skeletons } from '../components/ui'
import { LessonForm } from '../components/lessons/LessonForm'
import { LessonNotes } from '../components/lessons/LessonNotes'
import { Uploader } from '../components/photos/Uploader'
import { PhotoPages } from '../components/photos/PhotoPages'
import { ImageViewer } from '../components/photos/ImageViewer'
import type { LessonImage } from '../types'
import { NotFound } from './NotFound'
import { ScanButton } from '../components/scanner/QRScannerModal'

export function LessonViewer() {
  const { id = '' } = useParams()
  return <Lesson key={id} id={id} />
}

function Lesson({ id }: { id: string }) {
  const lesson = useLesson(id)
  const images = useImages(id)
  const { data: urls } = useSignedUrls((images.data ?? []).map((i) => i.storage_path))
  const client = useQueryClient()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const [deleting, setDeleting] = useState<LessonImage | null>(null)
  const [viewing, setViewing] = useState<number | null>(null)
  const [arranging, setArranging] = useState(false)
  const removeLesson = useAction(deleteLesson, 'Lesson deleted')
  const removeImage = useAction(deleteImage, 'Photo deleted')

  if (lesson.isError) return <LoadError onRetry={() => lesson.refetch()} />
  if (lesson.isPending) return <div className="mx-auto max-w-3xl space-y-4"><Skeletons count={1} className="h-24" /><Skeletons count={2} className="h-96" /></div>
  if (!lesson.data) return <NotFound what="lesson" />

  const l = lesson.data
  const list = images.data ?? []

  const reorder = async (next: LessonImage[]) => {
    client.setQueryData(['images', id], next) // show the new order immediately
    try {
      await reorderImages(id, next.map((i) => i.id))
    } catch (error) {
      toast.error(errorMessage(error))
    }
    await client.invalidateQueries({ queryKey: ['images', id] })
    void client.invalidateQueries({ queryKey: ['lessons'] })
  }

  return (
    <article className="grid items-start gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:pr-1">
        <Link to={`/subjects/${l.subject_id}`} className="btn-ghost -ml-3 mb-2 max-w-full">
          <ArrowLeft className="size-4 shrink-0" /> <span className="truncate">{l.subject.name}</span>
        </Link>
        <header className="mb-3">
          <h1 className="text-xl break-words">{l.title}</h1>
          <p className="text-[13px] text-muted">{formatDay(l.lesson_date)}</p>
        </header>
        <div className="mb-3 flex flex-wrap gap-1">
          <button className="btn-ghost -ml-3" onClick={() => setDialog('edit')}>Edit</button>
          {list.length > 1 && (
            <button className="btn-ghost" aria-pressed={arranging} onClick={() => setArranging(!arranging)}>{arranging ? 'Done' : 'Rearrange'}</button>
          )}
          <button className="btn-ghost ml-auto hover:text-red-600" onClick={() => setDialog('delete')}>Delete</button>
        </div>
        <LessonNotes lessonId={id} value={l.description ?? ''} />
        <div className="mt-2 mb-4 space-y-2">
          <Uploader lesson={l} nextOrder={Math.max(-1, ...list.map((i) => i.display_order)) + 1} />
          <ScanButton lessonId={id} subject={l.subject.name} title={l.title} />
        </div>
      </aside>

      <div className="min-w-0">
      {images.isError ? <LoadError onRetry={() => images.refetch()} />
        : images.isPending ? <Skeletons count={2} className="mx-auto mb-4 h-96 max-w-3xl" />
        : list.length ? (
          <PhotoPages images={list} urls={urls} arranging={arranging && list.length > 1} onReorder={reorder}
            onOpen={setViewing} onDelete={setDeleting} />
        ) : <p className="rounded-xl border border-dashed border-line py-16 text-center text-[13px] text-muted">No photos yet. Your pages will appear here.</p>}
      </div>

      {viewing !== null && list.length > 0 && <ImageViewer images={list} urls={urls} start={viewing} onClose={() => setViewing(null)} />}
      {dialog === 'edit' && <LessonForm subjectId={l.subject_id} lesson={l} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <ConfirmDialog title="Delete this lesson?" message="The lesson and all its photos will be permanently deleted."
          busy={removeLesson.isPending} onClose={() => setDialog(null)}
          onConfirm={() => removeLesson.mutate(id, { onSuccess: () => navigate(`/subjects/${l.subject_id}`, { replace: true }) })} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete this photo?" message="The photo will be permanently removed from this lesson."
          busy={removeImage.isPending} onClose={() => setDeleting(null)}
          onConfirm={() => removeImage.mutate(deleting.id, { onSuccess: () => setDeleting(null) })} />
      )}
    </article>
  )
}
