import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { clearUrlCache } from '../api/storage'

interface AuthState { user: User | null; loading: boolean; recovering: boolean; endRecovery: () => void }
const AuthContext = createContext<AuthState | null>(null)

// read before Supabase consumes and removes the link's #fragment
const openedFromRecoveryLink = window.location.hash.includes('type=recovery')

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [recovering, setRecovering] = useState(openedFromRecoveryLink)
  const client = useQueryClient()

  useEffect(() => {
    let currentId: string | undefined
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // never keep one account's data around for the next one
      if (currentId && currentId !== session?.user.id) {
        client.clear()
        clearUrlCache()
      }
      currentId = session?.user.id
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setUser((prev) => (prev?.id === session?.user.id && event !== 'USER_UPDATED' ? prev : session?.user ?? null))
      setLoading(false)
    })
    return () => data.subscription.unsubscribe()
  }, [client])

  return (
    <AuthContext.Provider value={{ user, loading, recovering, endRecovery: () => setRecovering(false) }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
