import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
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
  const enter = (rpc: string, args: object) => (e: FormEvent) => {
    e.preventDefault()
    run.mutate(async () => navigate(`/myclass/${await must<string>(supabase.rpc(rpc, args))}`))
  }
  return (
    <>
      <PageHeader title="MyClass">
        <button className="btn-secondary" onClick={() => setDialog('join')}>Join with code</button>
        <button className="btn-primary" onClick={() => setDialog('create')}><Plus className="size-4" /> New classroom</button>
      </PageHeader>
      {isError ? <LoadError onRetry={() => refetch()} /> : isPending ? <Skeletons count={2} className="mb-2 h-14" /> : !data.length
        ? <EmptyState title="No classrooms yet" text="Create one, or join with a code from a classmate." />
        : (
          <ul className="rows max-w-2xl">
            {data.map((r) => (
              <li key={r.id}>
                <Link to={`/myclass/${r.id}`} className="flex min-h-14 items-center gap-3 py-2 hover:bg-ink/5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{r.name}</span>
                    {r.description && <span className="block truncate text-xs text-muted">{r.description}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{plural(r.class_members[0]?.count ?? 0, 'member')}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      {dialog === 'create' && (
        <Modal title="New classroom" onClose={() => setDialog(undefined)}>
          <form className="space-y-3" onSubmit={enter('create_classroom', { p_name: name, p_description: description })}>
            <label className="label">Name<input className="field" required autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="label">Description (optional)<input className="field" maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
            <button className="btn-primary w-full" disabled={run.isPending || !name.trim()}>{run.isPending && <Spinner />} Create</button>
          </form>
        </Modal>
      )}
      {dialog === 'join' && (
        <Modal title="Join a classroom" onClose={() => setDialog(undefined)}>
          <form className="space-y-3" onSubmit={enter('join_classroom', { p_code: code })}>
            <label className="label">Invitation code<input className="field font-mono tracking-widest uppercase" required autoFocus maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} /></label>
            <button className="btn-primary w-full" disabled={run.isPending || !code.trim()}>{run.isPending && <Spinner />} Join</button>
          </form>
        </Modal>
      )}
    </>
  )
}
