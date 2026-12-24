import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

/** Refreshes the screen when data changes on another device (RLS limits events to your own rows). */
export function useRealtimeSync(userId: string) {
  const client = useQueryClient()
  useEffect(() => {
    let timer: number | undefined
    const refresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        for (const key of ['subjects', 'lessons', 'images']) void client.invalidateQueries({ queryKey: [key] })
      }, 300)
    }
    const channel = supabase.channel(`notebook-${userId}`)
    for (const table of ['subjects', 'lessons', 'lesson_images']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, refresh)
    }
    channel.subscribe()
    return () => {
      window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [client, userId])
}
