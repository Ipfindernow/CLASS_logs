import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/format'
import { Spinner } from '../components/ui'

type Mode = 'login' | 'signup' | 'forgot' | 'reset'
const COPY: Record<Mode, { title: string; text: string; action: string }> = {
  login: { title: 'Welcome back', text: 'Log in to open ClassLog.', action: 'Log in' },
  signup: { title: 'Create your ClassLog', text: 'All your lessons, private and in one place.', action: 'Sign up' },
  forgot: { title: 'Forgot your password?', text: "We'll email you a link to set a new one.", action: 'Send reset link' },
  reset: { title: 'Choose a new password', text: 'Use at least 8 characters.', action: 'Save password' },
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <div className="w-full max-w-xs animate-rise">
        <p className="mb-8 text-[15px] font-semibold tracking-tight">ClassLog</p>
        {children}
      </div>
    </main>
  )
}

export function AuthPage({ mode }: { mode: Mode }) {
  const { endRecovery } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')
  const copy = COPY[mode]

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const redirect = window.location.origin
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
        if (error) throw error
        if (!data.session) setSent(`We sent a confirmation link to ${email}. Open it, then log in.`)
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${redirect}/reset-password` })
        if (error) throw error
        setSent(`If an account exists for ${email}, a reset link is on its way.`)
      } else {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
        toast.success('Password updated')
        endRecovery()
        navigate('/', { replace: true })
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (sent)
    return (
      <Shell>
        <MailCheck className="size-6 text-brand" />
        <h1 className="mt-4 text-xl">Check your email</h1>
        <p className="mt-1 text-[13px] text-muted">{sent}</p>
        <Link className="btn-secondary mt-6" to="/login" onClick={() => setSent('')}>Back to log in</Link>
      </Shell>
    )

  return (
    <Shell>
      <h1 className="text-xl">{copy.title}</h1>
      <p className="mt-1 text-[13px] text-muted">{copy.text}</p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        {mode !== 'reset' && (
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="field" autoComplete="email" required value={email}
              onChange={(e) => setEmail(e.target.value)} />
          </div>
        )}
        {mode !== 'forgot' && (
          <div>
            <div className="flex items-baseline justify-between">
              <label className="label" htmlFor="password">{mode === 'reset' ? 'New password' : 'Password'}</label>
              {mode === 'login' && <Link to="/forgot-password" className="text-sm text-brand hover:underline">Forgot?</Link>}
            </div>
            <input id="password" type="password" className="field" required value={password}
              minLength={mode === 'login' ? undefined : 8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              onChange={(e) => setPassword(e.target.value)} />
          </div>
        )}
        {error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} {copy.action}</button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {mode === 'login' && <>New here? <Link className="font-semibold text-brand" to="/signup">Create an account</Link></>}
        {(mode === 'signup' || mode === 'forgot') && <><Link className="font-semibold text-brand" to="/login">Back to log in</Link></>}
      </p>
    </Shell>
  )
}
