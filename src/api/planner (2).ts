import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import { errorMessage, today } from '../lib/format'

export type Kind = 'test' | 'homework' | 'event'
export interface Item {
  id: string; kind: Kind; title: string; subject_id: string | null; description: string
  due_date: string; remind_days: number | null; done: boolean
}
export interface Note { id: string; title: string; body: string; category: string; pinned: boolean }
type Table = 'planner_items' | 'notes'

export const KINDS = {
  test: { label: 'Test', color: '#7c3aed' },
  homework: { label: 'Homework', color: '#d97706' },
  event: { label: 'Event', color: '#0891b2' },
}

function useRows<T>(table: Table, order: string) {
  return useQuery({
    queryKey: [table],
    queryFn: async () => {
      const { data, error } = await supabase.from(table).select('*').order(order)
      if (error) throw new Error(error.message)
      return data as T[]
    },
  })
}
export const useItems = () => useRows<Item>('planner_items', 'due_date')
export const useNotes = () => useRows<Note>('notes', 'created_at')

/** save: insert without id, update with id. remove: delete by id. */
export function useWrite<T extends { id?: string }>(table: Table) {
  const client = useQueryClient()
  const options = {
    onError: (e: unknown) => { toast.error(errorMessage(e)) },
    onSettled: () => client.invalidateQueries({ queryKey: [table] }),
  }
  const save = useMutation({
    ...options,
    mutationFn: async ({ id, ...values }: Partial<T> & { id?: string }) => {
      const { error } = id ? await supabase.from(table).update(values as never).eq('id', id) : await supabase.from(table).insert(values as never)
      if (error) throw new Error(error.message)
    },
  })
  const remove = useMutation({
    ...options,
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
  })
  return { save, remove }
}

export const daysUntil = (date: string) => Math.round((Date.parse(date) - Date.parse(today())) / 86_400_000)
export const dueLabel = (date: string) => {
  const n = daysUntil(date)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 0 ? `${-n} d overdue` : `In ${n} days`
}
/** Inside its reminder window and not finished. Past tests and events drop off; late homework stays. */
export const isReminding = (i: Item) =>
  !i.done && i.remind_days !== null && daysUntil(i.due_date) <= i.remind_days && (i.kind === 'homework' || daysUntil(i.due_date) >= 0)
