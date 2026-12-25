import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Check, CloudOff } from 'lucide-react'
import { updateLesson } from '../../api/data'
import { Spinner } from '../ui'

/** The lesson description, saved automatically as you type. */
export function LessonNotes({ lessonId, value }: { lessonId: string; value: string }) {
  const [text, setText] = useState(value)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const saved = useRef(value)
  const latest = useRef(value)
  const chain = useRef(Promise.resolve())
  const client = useQueryClient()

  const save = useRef(() => {
    // saves run one after another, so an older one can never overwrite a newer one
    chain.current = chain.current.then(async () => {
      const next = latest.current
      if (next === saved.current) return
      setStatus('saving')
      try {
        await updateLesson(lessonId, { description: next.trim() ? next : null })
        saved.current = next
        setStatus('saved')
        void client.invalidateQueries({ queryKey: ['lessons'] })
      } catch {
        setStatus('error')
      }
    })
  }).current

  // accept changes made elsewhere, unless there are unsaved edits here
  useEffect(() => {
    if (latest.current === saved.current) {
      saved.current = latest.current = value
      setText(value)
    }
  }, [value])

  useEffect(() => {
    latest.current = text
    if (text === saved.current) return
    const timer = window.setTimeout(save, 800)
    return () => window.clearTimeout(timer)
  }, [text, save])

  useEffect(() => () => save(), [save]) // don't lose the last keystrokes when leaving

  return (
    <div>
      <textarea className="field min-h-24 resize-y leading-7 [field-sizing:content]" aria-label="Lesson description"
        placeholder="Add a description or a few notes about this lesson…" maxLength={5000}
        value={text} onChange={(e) => setText(e.target.value)} onBlur={save} />
      <p className="mt-1 flex h-5 items-center gap-1.5 text-xs text-muted" role="status">
        {status === 'saving' && <><Spinner className="size-3" /> Saving…</>}
        {status === 'saved' && <><Check className="size-3.5 text-green-600" /> Saved</>}
        {status === 'error' && (
          <button className="flex items-center gap-1.5 text-red-600" onClick={save}>
            <CloudOff className="size-3.5" /> Not saved. Tap to retry.
          </button>
        )}
      </p>
    </div>
  )
}
