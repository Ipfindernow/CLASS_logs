import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ThemeToggle } from '../components/layout/ThemeToggle'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useUploads } from '../context/UploadContext'
import { errorMessage } from '../lib/format'
import { PageHeader, Spinner } from '../components/ui'
import type { Profile } from '../types'

export function Settings() {
  const { user } = useAuth()
  const { items } = useUploads()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const profile = useQuery({
    queryKey: ['profile', user!.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', user!.id).maybeSingle()
      if (error) throw error
      return data as Profile | null
    },
  })

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) toast.error(errorMessage(error))
    else { setPassword(''); toast.success('Password updated') }
  }

  const logout = async (scope: 'local' | 'global') => {
    if (items.some((i) => i.status !== 'error') && !window.confirm('Some photos are not uploaded yet. Log out anyway?')) return
    const { error } = await supabase.auth.signOut({ scope })
    if (error) toast.error(errorMessage(error))
  }

  return (
    <div className="max-w-md">
      <PageHeader title="Settings" />
      <section className="rows">
        <div className="flex items-center justify-between gap-4 py-3 text-[13px]">
          <span className="text-muted">Email</span><span className="min-w-0 font-medium break-all">{user!.email}</span>
        </div>
        {profile.data && (
          <div className="flex items-center justify-between gap-4 py-3 text-[13px]">
            <span className="text-muted">Member since</span>
            <span className="font-medium">{new Date(profile.data.created_at).toLocaleDateString(undefined, { dateStyle: 'long' })}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-4 py-2 text-[13px]">
          <span className="text-muted">Appearance</span><ThemeToggle />
        </div>
      </section>
      <form onSubmit={changePassword} className="mt-8">
        <label className="label" htmlFor="new-password">New password</label>
        <div className="flex gap-2">
          <input id="new-password" type="password" autoComplete="new-password" minLength={8} required className="field"
            value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="btn-secondary shrink-0" disabled={busy}>{busy && <Spinner />} Update</button>
        </div>
      </form>
      <div className="mt-8 flex flex-wrap gap-2">
        <button className="btn-secondary" onClick={() => logout('local')}>Log out</button>
        <button className="btn-ghost" onClick={() => logout('global')}>Log out on all devices</button>
      </div>
    </div>
  )
}
