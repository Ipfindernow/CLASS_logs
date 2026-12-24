import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import * as api from '../api/data'
import { getSignedUrls } from '../api/storage'
import { errorMessage } from '../lib/format'

export const useSubjects = () => useQuery({ queryKey: ['subjects'], queryFn: api.listSubjects })
export const useSubject = (id: string) =>
  useQuery({ queryKey: ['subjects', id], queryFn: () => api.getSubject(id) })
export const useLessons = (subjectId: string) =>
  useQuery({ queryKey: ['lessons', 'subject', subjectId], queryFn: () => api.listLessons(subjectId) })
export const useRecentLessons = (limit: number) =>
  useQuery({ queryKey: ['lessons', 'recent', limit], queryFn: () => api.listRecentLessons(limit) })
export const useLesson = (id: string) =>
  useQuery({ queryKey: ['lessons', 'one', id], queryFn: () => api.getLesson(id) })
export const useImages = (lessonId: string) =>
  useQuery({ queryKey: ['images', lessonId], queryFn: () => api.listImages(lessonId), enabled: lessonId !== '' })
export const useLessonSearch = (term: string) =>
  useQuery({
    queryKey: ['lessons', 'search', term],
    queryFn: () => api.searchLessons(term),
    enabled: term.length > 0,
    placeholderData: keepPreviousData,
  })

export const useSignedUrls = (paths: string[]) =>
  useQuery({
    queryKey: ['urls', paths],
    queryFn: () => getSignedUrls(paths),
    enabled: paths.length > 0,
    staleTime: 40 * 60_000,
    refetchInterval: 45 * 60_000,
    placeholderData: keepPreviousData,
  })

/** A mutation that refreshes all data and reports the outcome with a toast. */
export function useAction<A, R>(fn: (arg: A) => Promise<R>, success?: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => { if (success) toast.success(success) },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () =>
      Promise.all(['subjects', 'lessons', 'images'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  })
}
