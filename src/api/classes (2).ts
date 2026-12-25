import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import { errorMessage } from '../lib/format'

export interface Room { id: string; name: string; description: string; class_members: { count: number }[] }
export interface Member { user_id: string; display_name: string; is_admin: boolean; can_subjects: boolean; can_upload: boolean; can_manage: boolean }
export interface ClassSubject { id: string; name: string }
export interface ClassLesson { id: string; subject_id: string; title: string; description: string; file_path: string | null; file_name: string | null; uploader_name: string; created_at: string }

export async function must<T = unknown>(query: PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>) {
  const { data, error } = await query
  if (error) throw new Error(explain(error))
  return data as T
}

/** Turns database errors into something a person can act on, keeping the original text. */
export function explain({ message, code }: { message: string; code?: string }) {
  if (code === 'PGRST116') return 'Nothing changed. You may not have permission, or it was already deleted.'
  if (/row-level security|permission denied|unauthorized/i.test(message))
    return `The database refused this. Ask the classroom administrator for permission. If you are the administrator, run 006_myclass_repair.sql in Supabase. (${message})`
  if (/does not exist|could not find|schema cache|bucket not found/i.test(message))
    return `The database needs an update: run 006_myclass_repair.sql in Supabase. (${message})`
  return message
}
export const useRooms = () => useQuery({
  queryKey: ['class'],
  queryFn: () => must<Room[]>(supabase.from('classrooms').select('*, class_members(count)').order('name')),
})
export const useRoom = (id: string) => useQuery({
  queryKey: ['class', id],
  refetchInterval: 30_000,
  queryFn: async () => {
    const [members, subjects, lessons, codes] = await Promise.all([
      must<Member[]>(supabase.from('class_members').select('*').eq('class_id', id).order('display_name')),
      must<ClassSubject[]>(supabase.from('class_subjects').select('*').eq('class_id', id).order('name')),
      must<ClassLesson[]>(supabase.from('class_lessons').select('*').eq('class_id', id).order('created_at', { ascending: false })),
      must<{ code: string }[]>(supabase.from('class_codes').select('code').eq('class_id', id)), // admins only
    ])
    return { members, subjects, lessons, code: codes[0]?.code }
  },
})

export function useRun() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (job: () => Promise<unknown>) => job(),
    onError: (e) => toast.error(errorMessage(e), { duration: 10_000 }),
    onSettled: () => client.invalidateQueries({ queryKey: ['class'] }),
  })
}

export async function addLesson(classId: string, subjectId: string, title: string, description: string, file?: File) {
  let path: string | null = null
  if (file) {
    if (file.size > 20 * 1024 * 1024) throw new Error('Files can be up to 20 MB.')
    const ext = file.name.includes('.') ? file.name.split('.').pop()!.replace(/\W/g, '') : 'bin'
    path = `${classId}/${crypto.randomUUID()}.${ext}`
    await must(supabase.storage.from('class-files').upload(path, file))
  }
  try {
    await must(supabase.from('class_lessons').insert({ class_id: classId, subject_id: subjectId, title, description, file_path: path, file_name: file?.name ?? null }))
  } catch (e) {
    // don't leave a file behind for a lesson that was never saved (best effort)
    if (path) await supabase.storage.from('class-files').remove([path])
    throw e
  }
}
/** Remove files first, while the rows that grant access still exist. */
export async function removeFiles(lessons: ClassLesson[]) {
  const paths = lessons.flatMap((l) => (l.file_path ? [l.file_path] : []))
  if (paths.length) await must(supabase.storage.from('class-files').remove(paths))
}
export async function openFile(lesson: ClassLesson) {
  const tab = window.open('', '_blank')
  try {
    const data = await must<{ signedUrl: string }>(supabase.storage.from('class-files').createSignedUrl(lesson.file_path!, 300, { download: lesson.file_name ?? true }))
    if (tab) tab.location.href = data.signedUrl
    else location.href = data.signedUrl
  } catch (e) { tab?.close(); throw e }
}
