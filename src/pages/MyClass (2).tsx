import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Plus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { must, useRooms, useRun } from '../api/classes'
import { supabase } from '../lib/supabase'
import { plural } from '../lib/format'
import { EmptyState, LoadError, Modal, PageHeader, Skeletons, Spinner } from '../components/ui'

export function MyClassPage() {
  const { data, isError, isPending, refetch } = useRooms()
  const run = useRun()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'create' | 'join'>()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [code, setCode] = useState('')
  const enter = (rpc: string, args: object, message: string) => (e: FormEvent) => {
    e.preventDefault()
    run.mutate(async () => {
      const id = await must<string>(supabase.rpc(rpc, args))
      toast.success(message)
      navigate(`/myclass/${id}`)
    })
  }
  return (
    <>
      <PageHeader title="MyClass">
        <button className="btn-info" onClick={() => setDialog('join')}>Join with code</button>
        <button className="btn-primary" onClick={() => setDialog('create')}><Plus className="size-4" /> New classroom</button>
      </PageHeader>
      {isError ? <LoadError onRetry={() => refetch()} /> : isPending ? <Skeletons count={2} className="mb-2 h-16" /> : !data.length
        ? <EmptyState title="No classrooms yet" text="Create one, or join with a code from a classmate." />
        : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.map((r) => (
              <li key={r.id}>
                <Link to={`/myclass/${r.id}`} className="card flex min-h-16 items-center gap-3 px-3 py-2 hover:border-brand/50 active:bg-brand-soft">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Users className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-muted">{plural(r.class_members[0]?.count ?? 0, 'member')}{r.description && ` · ${r.description}`}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-brand" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      {dialog === 'create' && (
        <Modal title="New classroom" onClose={() => setDialog(undefined)}>
          <form className="space-y-3" onSubmit={enter('create_classroom', { p_name: name, p_description: description }, 'Classroom created')}>
            <label className="label">Name<input className="field" required autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="label">Description (optional)<input className="field" maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
            <button className="btn-primary w-full" disabled={run.isPending || !name.trim()}>{run.isPending && <Spinner />} Create classroom</button>
          </form>
        </Modal>
      )}
      {dialog === 'join' && (
        <Modal title="Join a classroom" onClose={() => setDialog(undefined)}>
          <form className="space-y-3" onSubmit={enter('join_classroom', { p_code: code }, 'You joined the classroom')}>
            <label className="label">Invitation code<input className="field font-mono tracking-widest uppercase" required autoFocus maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} /></label>
            <button className="btn-primary w-full" disabled={run.isPending || !code.trim()}>{run.isPending && <Spinner />} Join</button>
          </form>
        </Modal>
      )}
    </>
  )
}
