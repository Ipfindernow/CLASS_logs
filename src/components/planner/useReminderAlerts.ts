import { useEffect } from 'react'
import { dueLabel, isReminding, useItems } from '../../api/planner'
import { today } from '../../lib/format'

/** One browser alert per item per day, while ClassLog is open. */
export function useReminderAlerts() {
  const { data } = useItems()
  useEffect(() => {
    const check = () => {
      if (!('Notification' in window) || Notification.permission !== 'granted') return
      for (const item of (data ?? []).filter(isReminding)) {
        const key = `reminded-${item.id}-${today()}`
        try {
          if (localStorage.getItem(key)) continue
          new Notification(`ClassLog: ${item.title}`, { body: dueLabel(item.due_date), tag: key })
          localStorage.setItem(key, '1')
        } catch { /* some mobile browsers block page notifications */ }
      }
    }
    check()
    const timer = window.setInterval(check, 60_000)
    return () => window.clearInterval(timer)
  }, [data])
  return (data ?? []).filter(isReminding).length
}
