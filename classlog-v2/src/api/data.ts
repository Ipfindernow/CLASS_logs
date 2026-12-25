import { supabase } from '../lib/supabase'
import type {
  Lesson, LessonImage, LessonInput, LessonSummary, Subject, SubjectInput, SubjectWithCount,
} from '../types'
import { flushStorageCleanup } from './storage'

function unwrap<T>({ data, error }: { data: unknown; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data as T
}

// ── Subjects ────────────────────────────────────────────
type SubjectRow = Subject & { lessons: { count: number }[] }
const toSubject = ({ lessons, ...s }: SubjectRow): SubjectWithCount => ({ ...s, lesson_count: lessons[0]?.count ?? 0 })

export async function listSubjects() {
  const rows = unwrap<SubjectRow[]>(await supabase.from('subjects').select('*, lessons(count)').eq('lessons.is_draft', false).order('name'))
  return rows.map(toSubject)
}

export async function getSubject(id: string) {
  const row = unwrap<SubjectRow | null>(
    await supabase.from('subjects').select('*, lessons(count)').eq('lessons.is_draft', false).eq('id', id).maybeSingle(),
  )
  return row && toSubject(row)
}

export const createSubject = async (input: SubjectInput) =>
  unwrap<Subject>(await supabase.from('subjects').insert(input).select().single())

export const updateSubject = async (id: string, input: Partial<SubjectInput>) =>
  unwrap<Subject>(await supabase.from('subjects').update(input).eq('id', id).select().single())

export const markSubjectOpened = async (id: string) => {
  unwrap(await supabase.from('subjects').update({ last_opened_at: new Date().toISOString() }).eq('id', id))
}

export async function deleteSubject(id: string) {
  unwrap(await supabase.from('subjects').delete().eq('id', id).select().single())
  await flushStorageCleanup()
}

// ── Lessons ─────────────────────────────────────────────
type LessonRow = Lesson & {
  subject: LessonSummary['subject']
  image_count: { count: number }[]
  cover: { storage_path: string }[]
}
const LESSON_SELECT =
  '*, subject:subjects(id,name,color,icon), image_count:lesson_images(count), cover:lesson_images(storage_path)'

const lessonQuery = () =>
  supabase
    .from('lessons')
    .select(LESSON_SELECT)
    .eq('is_draft', false)
    .order('display_order', { referencedTable: 'cover' })
    .limit(1, { referencedTable: 'cover' })

const toSummaries = (rows: LessonRow[]): LessonSummary[] =>
  rows.map(({ image_count, cover, ...l }) => ({
    ...l,
    image_count: image_count[0]?.count ?? 0,
    cover_path: cover[0]?.storage_path ?? null,
  }))

export const listLessons = async (subjectId: string) =>
  toSummaries(unwrap<LessonRow[]>(await lessonQuery().eq('subject_id', subjectId)))

export const listRecentLessons = async (limit: number) =>
  toSummaries(unwrap<LessonRow[]>(await lessonQuery().order('created_at', { ascending: false }).limit(limit)))

export async function searchLessons(term: string) {
  // escape LIKE wildcards, then quote the value for PostgREST's or() syntax
  const like = term.replace(/[\\%_]/g, '\\$&')
  const value = `"%${like.replace(/[\\"]/g, '\\$&')}%"`
  return toSummaries(
    unwrap<LessonRow[]>(
      await lessonQuery()
        .or(`title.ilike.${value},description.ilike.${value}`)
        .order('lesson_date', { ascending: false })
        .limit(50),
    ),
  )
}

export async function getLesson(id: string) {
  const rows = toSummaries(unwrap<LessonRow[]>(await lessonQuery().eq('id', id)))
  return rows[0] ?? null
}

export const createLesson = async (subjectId: string, input: LessonInput) =>
  unwrap<Lesson>(await supabase.from('lessons').insert({ ...input, subject_id: subjectId }).select().single())

export const updateLesson = async (id: string, input: Partial<LessonInput>) =>
  unwrap<Lesson>(await supabase.from('lessons').update(input).eq('id', id).select().single())

export async function deleteLesson(id: string) {
  unwrap(await supabase.from('lessons').delete().eq('id', id).select().single())
  await flushStorageCleanup()
}

// ── Photos ──────────────────────────────────────────────
export const listImages = async (lessonId: string) =>
  unwrap<LessonImage[]>(
    await supabase.from('lesson_images').select('*').eq('lesson_id', lessonId)
      .order('display_order').order('created_at'),
  )

export async function deleteImage(id: string) {
  unwrap(await supabase.from('lesson_images').delete().eq('id', id).select().single())
  await flushStorageCleanup()
}

export const setImageCategory = async ({ id, category }: { id: string; category: string }) => {
  unwrap(await supabase.from('lesson_images').update({ category }).eq('id', id).select().single())
}

export const reorderImages = async (lessonId: string, ids: string[]) => {
  unwrap(await supabase.rpc('reorder_lesson_images', { p_lesson_id: lessonId, p_ids: ids }))
}
