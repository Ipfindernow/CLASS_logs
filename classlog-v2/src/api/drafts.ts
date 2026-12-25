import { supabase } from '../lib/supabase'
import type { Lesson, LessonInput } from '../types'
import { deleteLesson } from './data'

export async function saveDraft(subjectId: string, input: LessonInput, id?: string) {
  const values = { ...input, title: input.title || 'Untitled lesson' }
  const query = id
    ? supabase.from('lessons').update(values).eq('id', id)
    : supabase.from('lessons').insert({ ...values, subject_id: subjectId, is_draft: true })
  const { data, error } = await query.select().single()
  if (error) throw new Error(error.message)
  return data as Lesson
}

export async function publishDraft(id: string) {
  const { error } = await supabase.from('lessons').update({ is_draft: false }).eq('id', id)
  if (error) throw new Error(error.message)
}

/** Drafts left behind by a closed tab. */
export async function sweepDrafts() {
  const before = new Date(Date.now() - 24 * 3600_000).toISOString()
  const { data } = await supabase.from('lessons').select('id').eq('is_draft', true).lt('created_at', before)
  for (const row of data ?? []) await deleteLesson(row.id)
}
