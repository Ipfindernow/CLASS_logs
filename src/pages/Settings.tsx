import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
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
    <div className="max-w-xl">
      <PageHeader title="Settings" />
      <section className="card p-5">
        <h2 className="text-lg font-semibold">Account</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div><dt className="text-muted">Email</dt><dd className="font-medium break-all">{user!.email}</dd></div>
          {profile.data && (
            <div><dt className="text-muted">Member since</dt>
              <dd className="font-medium">{new Date(profile.data.created_at).toLocaleDateString(undefined, { dateStyle: 'long' })}</dd></div>
          )}
        </dl>
      </section>
      <form onSubmit={changePassword} className="card mt-4 p-5">
        <h2 className="text-lg font-semibold">Change password</h2>
        <label className="label mt-3" htmlFor="new-password">New password</label>
        <input id="new-password" type="password" autoComplete="new-password" minLength={8} required className="field"
          value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn-primary mt-3" disabled={busy}>{busy && <Spinner />} Update password</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-secondary" onClick={() => logout('local')}><LogOut className="size-4" /> Log out</button>
        <button className="btn-ghost" onClick={() => logout('global')}>Log out on all devices</button>
      </div>
    </div>
  )
}
