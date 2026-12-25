import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { BUCKET, supabase } from '../lib/supabase'
import { uploadWithProgress } from '../api/storage'
import { prepareImage, validateImage } from '../lib/images'
import { errorMessage, plural } from '../lib/format'
import type { Category } from '../components/scanner/categories'

export type UploadStatus = 'staged' | 'queued' | 'uploading' | 'error'
export interface UploadItem {
  id: string
  lessonId: string
  subjectId: string
  file: File
  preview: string
  status: UploadStatus
  progress: number
  order: number
  category: Category
  error?: string
}
interface Uploads {
  items: UploadItem[]
  add: (lesson: { id: string; subject_id: string }, files: File[]) => void
  start: (lessonId: string, firstOrder: number, target?: { id: string; subject_id: string }) => void
  setCategory: (id: string, category: Category) => void
  move: (id: string, by: number) => void
  retry: (id: string) => void
  remove: (id: string) => void
}
const UploadContext = createContext<Uploads | null>(null)
const PARALLEL = 3
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/** Lives above the router, so uploads keep running while you move around the app. */
export function UploadProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [items, setItems] = useState<UploadItem[]>([])
  const active = useRef(new Set<string>())
  const client = useQueryClient()

  const patch = useCallback(
    (id: string, changes: Partial<UploadItem>) =>
      setItems((list) => list.map((i) => (i.id === id ? { ...i, ...changes } : i))),
    [],
  )
  const drop = useCallback((id: string) => {
    setItems((list) => {
      const item = list.find((i) => i.id === id)
      if (item) URL.revokeObjectURL(item.preview)
      return list.filter((i) => i.id !== id)
    })
  }, [])

  const run = useCallback(
    async (item: UploadItem) => {
      patch(item.id, { status: 'uploading', progress: 0, error: undefined })
      try {
        const blob = await prepareImage(item.file)
        const path = `${userId}/${item.subjectId}/${item.lessonId}/${crypto.randomUUID()}.${EXT[blob.type]}`
        await uploadWithProgress(path, blob, (p) => patch(item.id, { progress: p }))
        const { error } = await supabase.from('lesson_images').insert({
          lesson_id: item.lessonId,
          subject_id: item.subjectId,
          storage_path: path,
          file_name: item.file.name.slice(-255),
          display_order: item.order,
          category: item.category,
        })
        if (error) {
          await supabase.storage.from(BUCKET).remove([path]) // don't leave an orphan file
          throw error
        }
        await Promise.all(
          ['images', 'lessons', 'subjects'].map((key) => client.invalidateQueries({ queryKey: [key] })),
        )
        drop(item.id)
      } catch (error) {
        patch(item.id, { status: 'error', error: errorMessage(error) })
        toast.error(`Couldn't upload ${item.file.name}`)
      } finally {
        active.current.delete(item.id)
      }
    },
    [client, drop, patch, userId],
  )

  useEffect(() => {
    for (const item of items) {
      if (active.current.size >= PARALLEL) break
      if (item.status === 'queued' && !active.current.has(item.id)) {
        active.current.add(item.id)
        void run(item)
      }
    }
  }, [items, run])

  const busy = items.some((i) => i.status === 'queued' || i.status === 'uploading')
  useEffect(() => {
    if (!busy) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  const add: Uploads['add'] = (lesson, files) => {
    const accepted: UploadItem[] = []
    for (const file of files) {
      const problem = validateImage(file)
      if (problem) toast.error(problem)
      else
        accepted.push({
          id: crypto.randomUUID(), lessonId: lesson.id, subjectId: lesson.subject_id, file,
          preview: URL.createObjectURL(file), status: 'staged', progress: 0, order: 0, category: 'normal',
        })
    }
    setItems((list) => [...list, ...accepted])
  }

  const start: Uploads['start'] = (lessonId, firstOrder, target) => {
    setItems((list) => {
      const pending = list.filter((i) => i.lessonId === lessonId && i.status !== 'staged')
      let order = Math.max(firstOrder, ...pending.map((i) => i.order + 1))
      return list.map((i) =>
        i.lessonId === lessonId && i.status === 'staged' ? { ...i, status: 'queued', order: order++, ...(target && { lessonId: target.id, subjectId: target.subject_id }) } : i,
      )
    })
    const count = items.filter((i) => i.lessonId === lessonId && i.status === 'staged').length
    toast.info(`Uploading ${plural(count, 'photo')}…`)
  }

  return (
    <UploadContext.Provider
      value={{ items, add, start,
        setCategory: (id, category) => patch(id, { category }),
        move: (id, by) => setItems((list) => {
          const same = list.filter((i) => i.lessonId === list.find((x) => x.id === id)?.lessonId)
          const other = same[same.findIndex((i) => i.id === id) + by]
          const next = [...list]
          const a = next.findIndex((i) => i.id === id), b = next.indexOf(other)
          if (a >= 0 && b >= 0) [next[a], next[b]] = [next[b], next[a]]
          return next
        }), retry: (id) => patch(id, { status: 'queued', error: undefined }), remove: drop }}
    >
      {children}
    </UploadContext.Provider>
  )
}

export function useUploads() {
  const ctx = useContext(UploadContext)
  if (!ctx) throw new Error('useUploads must be used inside UploadProvider')
  return ctx
}
