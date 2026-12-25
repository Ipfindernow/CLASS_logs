import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Users } from 'lucide-react'
import { must, useRooms, useRun } from '../api/classes'
import { supabase } from '../lib/supabase'
import { plural } from '../lib/format'
import { EmptyState, LoadError, PageHeader, Skeletons } from '../components/ui'

export function MyClassPage() {
  const { data, isError, isPending, refetch } = useRooms()
  const run = useRun()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [code, setCode] = useState('')
  const enter = (rpc: string, args: object) => (e: FormEvent) => {
    e.preventDefault()
    run.mutate(async () => navigate(`/myclass/${await must<string>(supabase.rpc(rpc, args))}`))
  }
  return (
    <>
      <PageHeader title="MyClass" subtitle="Shared subjects and lessons with your classmates." />
      <div className="mb-6 grid gap-3 lg:grid-cols-2">
        <form className="card space-y-2 p-4" onSubmit={enter('create_classroom', { p_name: name, p_description: description })}>
          <h2 className="text-base">Create a classroom</h2>
          <input className="field" required maxLength={80} placeholder="Classroom name" aria-label="Classroom name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="field" maxLength={300} placeholder="Description (optional)" aria-label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <button className="btn-primary" disabled={run.isPending || !name.trim()}>Create</button>
        </form>
        <form className="card space-y-2 p-4" onSubmit={enter('join_classroom', { p_code: code })}>
          <h2 className="text-base">Join with a code</h2>
          <input className="field font-mono tracking-widest uppercase" required maxLength={8} placeholder="8-character code" aria-label="Invitation code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn-secondary" disabled={run.isPending || !code.trim()}>Join classroom</button>
        </form>
      </div>
      {isError ? <LoadError onRetry={() => refetch()} /> : isPending ? <Skeletons count={2} className="h-20" /> : !data.length
        ? <EmptyState icon={Users} title="No classrooms yet" text="Create one, or join with a code from a classmate." />
        : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((r) => (
              <Link key={r.id} to={`/myclass/${r.id}`} className="card min-w-0 p-4 transition hover:shadow-lift">
                <h2 className="truncate text-base">{r.name}</h2>
                <p className="truncate text-sm text-muted">{r.description || 'No description'}</p>
                <p className="eyebrow mt-3">{plural(r.class_members[0]?.count ?? 0, 'member')}</p>
              </Link>
            ))}
          </div>
        )}
    </>
  )
}
