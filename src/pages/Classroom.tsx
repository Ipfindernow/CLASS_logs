import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, Download, Folder, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { addLesson, must, openFile, removeFiles, useRoom, useRooms, useRun, type ClassLesson, type ClassSubject, type Room } from '../api/classes'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { plural, timeAgo } from '../lib/format'
import { ConfirmDialog, LoadError, Modal, PageHeader, Skeletons, Spinner } from '../components/ui'
import { NotFound } from './NotFound'

type Editing = { kind: 'subject'; row: ClassSubject } | { kind: 'lesson'; row: ClassLesson }
const PERMS = [['can_subjects', 'Create subjects'], ['can_upload', 'Upload lessons'], ['can_manage', 'Manage subjects & lessons']] as const

export function ClassroomPage() {
  const { id = '' } = useParams()
  const rooms = useRooms()
  const room = rooms.data?.find((r) => r.id === id)
  if (rooms.isError) return <LoadError onRetry={() => rooms.refetch()} />
  if (rooms.isPending) return <Skeletons />
  return room ? <Classroom key={id} room={room} rooms={rooms.data} /> : <NotFound what="classroom" />
}

function Classroom({ room, rooms }: { room: Room; rooms: Room[] }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, isError, refetch } = useRoom(room.id)
  const run = useRun()
  const [tab, setTab] = useState('Subjects')
  const [open, setOpen] = useState<string>()
  const [subjectName, setSubjectName] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Editing>()
  const [confirm, setConfirm] = useState<{ title: string; message: string; label: string; job: () => Promise<unknown> }>()
  if (isError) return <LoadError onRetry={() => refetch()} />
  if (!data) return <Skeletons />

  const me = data.members.find((m) => m.user_id === user!.id)
  const admin = !!me?.is_admin
  const subject = data.subjects.find((s) => s.id === open)
  const lessons = data.lessons.filter((l) => l.subject_id === open)
  const table = (name: string) => supabase.from(name)

  const submitLesson = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const file = f.get('file') as File
    run.mutate(() => addLesson(room.id, open!, String(f.get('title')).trim(), String(f.get('description')), file.size ? file : undefined),
      { onSuccess: () => { setAdding(false); toast.success('Lesson added') } })
  }
  const submitEdit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    const target = editing!.kind === 'subject' ? 'class_subjects' : 'class_lessons'
    run.mutate(() => must(table(target).update(f).eq('id', editing!.row.id).select().single()), { onSuccess: () => setEditing(undefined) })
  }

  return (
    <>
      <Link to="/myclass" className="btn-ghost -ml-3 mb-2"><ArrowLeft className="size-4" /> MyClass</Link>
      <PageHeader title={room.name} subtitle={`${plural(data.members.length, 'member')}${admin ? ' · You are the administrator' : ''}${room.description ? ` · ${room.description}` : ''}`}>
        {rooms.length > 1 && (
          <select className="field w-auto" aria-label="Switch classroom" value={room.id} onChange={(e) => navigate(`/myclass/${e.target.value}`)}>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
      </PageHeader>
      <div className="mb-4 flex gap-1" role="tablist">
        {['Subjects', 'Members', 'Settings'].map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={tab === t ? 'btn-primary' : 'btn-ghost'}>{t}</button>
        ))}
      </div>

      {tab === 'Subjects' && !subject && (
        <>
          {(admin || me?.can_subjects) && (
            <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); run.mutate(() => must(table('class_subjects').insert({ class_id: room.id, name: subjectName.trim() })), { onSuccess: () => setSubjectName('') }) }}>
              <input className="field max-w-xs" required maxLength={80} placeholder="New subject name" aria-label="New subject name" value={subjectName} onChange={(e) => setSubjectName(e.target.value)} />
              <button className="btn-secondary" disabled={run.isPending || !subjectName.trim()}>Add subject</button>
            </form>
          )}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
            {data.subjects.map((s) => (
              <div key={s.id} className="card flex h-16 items-center gap-2 px-3">
                <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setOpen(s.id)}>
                  <Folder className="size-4 shrink-0 text-brand" />
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{s.name}</span><span className="text-xs text-muted">{plural(data.lessons.filter((l) => l.subject_id === s.id).length, 'lesson')}</span></span>
                </button>
                {(admin || me?.can_manage) && <>
                  <button className="icon-btn size-8" aria-label={`Rename ${s.name}`} onClick={() => setEditing({ kind: 'subject', row: s })}><Pencil className="size-3.5" /></button>
                  <button className="icon-btn size-8" aria-label={`Delete ${s.name}`} onClick={() => setConfirm({ title: `Delete ${s.name}?`, message: 'Its lessons and files are deleted too.', label: 'Delete', job: async () => { await removeFiles(data.lessons.filter((l) => l.subject_id === s.id)); await must(table('class_subjects').delete().eq('id', s.id)) } })}><Trash2 className="size-3.5" /></button>
                </>}
              </div>
            ))}
          </div>
          {!data.subjects.length && <p className="text-sm text-muted">No subjects yet.</p>}
        </>
      )}

      {tab === 'Subjects' && subject && (
        <section className="card px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button className="icon-btn" aria-label="Back to subjects" onClick={() => setOpen(undefined)}><ArrowLeft className="size-4" /></button>
            <h2 className="mr-auto text-lg">{subject.name}</h2>
            {(admin || me?.can_upload) && <button className="btn-primary" onClick={() => setAdding(true)}>Upload lesson</button>}
          </div>
          <ul className="divide-y divide-line">
            {lessons.map((l) => (
              <li key={l.id} className="flex items-center gap-2 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold break-words">{l.title}</p>
                  {l.description && <p className="text-sm break-words whitespace-pre-line text-muted">{l.description}</p>}
                  <p className="truncate text-xs text-muted">{l.uploader_name} · {timeAgo(l.created_at)}{l.file_name && ` · ${l.file_name}`}</p>
                </div>
                {l.file_path && <button className="icon-btn" aria-label={`Download ${l.title}`} onClick={() => run.mutate(() => openFile(l))}><Download className="size-4" /></button>}
                {(admin || me?.can_manage) && <>
                  <button className="icon-btn size-9" aria-label={`Edit ${l.title}`} onClick={() => setEditing({ kind: 'lesson', row: l })}><Pencil className="size-3.5" /></button>
                  <button className="icon-btn size-9" aria-label={`Delete ${l.title}`} onClick={() => setConfirm({ title: 'Delete this lesson?', message: l.title, label: 'Delete', job: async () => { await removeFiles([l]); await must(table('class_lessons').delete().eq('id', l.id)) } })}><Trash2 className="size-3.5" /></button>
                </>}
              </li>
            ))}
          </ul>
          {!lessons.length && <p className="py-4 text-sm text-muted">No lessons yet.</p>}
        </section>
      )}

      {tab === 'Members' && (
        <ul className="card divide-y divide-line px-4">
          {data.members.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
              <span className="mr-auto min-w-0 truncate font-semibold">{m.display_name}{m.user_id === user!.id && ' (you)'}</span>
              {m.is_admin ? <span className="eyebrow">Administrator</span> : admin && <>
                {PERMS.map(([key, label]) => (
                  <label key={key} className="flex items-center gap-1.5 text-xs">
                    <input type="checkbox" className="size-4 accent-brand" checked={m[key]} disabled={run.isPending}
                      onChange={(e) => run.mutate(() => must(table('class_members').update({ [key]: e.target.checked }).eq('class_id', room.id).eq('user_id', m.user_id)))} />{label}
                  </label>
                ))}
                <button className="btn-ghost text-red-600" onClick={() => setConfirm({ title: `Remove ${m.display_name}?`, message: 'They lose access. Reset the invitation code if they should not rejoin.', label: 'Remove', job: () => must(table('class_members').delete().eq('class_id', room.id).eq('user_id', m.user_id)) })}>Remove</button>
              </>}
            </li>
          ))}
        </ul>
      )}

      {tab === 'Settings' && (
        <div className="max-w-xl space-y-3">
          {admin ? <>
            <section className="card p-4">
              <p className="eyebrow">Invitation code</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="mr-auto font-mono text-2xl tracking-[0.2em]">{data.code}</span>
                <button className="btn-secondary" onClick={() => navigator.clipboard.writeText(data.code!).then(() => toast.success('Code copied'), () => toast.error('Copy it by hand.'))}><Copy className="size-4" /> Copy</button>
                <button className="btn-ghost" onClick={() => run.mutate(() => must(supabase.rpc('reset_class_code', { c: room.id })))}>New code</button>
              </div>
            </section>
            <form className="card space-y-2 p-4" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); run.mutate(() => must(table('classrooms').update(f).eq('id', room.id)), { onSuccess: () => toast.success('Saved') }) }}>
              <input name="name" className="field" required maxLength={80} aria-label="Classroom name" defaultValue={room.name} />
              <textarea name="description" className="field" aria-label="Description" placeholder="Description" defaultValue={room.description} />
              <button className="btn-primary">Save changes</button>
            </form>
            <button className="btn-danger" onClick={() => setConfirm({ title: 'Delete this classroom?', message: 'All its subjects, lessons and files are deleted for everyone.', label: 'Delete', job: async () => { await removeFiles(data.lessons); await must(table('classrooms').delete().eq('id', room.id)); navigate('/myclass') } })}>Delete classroom</button>
          </> : (
            <button className="btn-danger" onClick={() => setConfirm({ title: 'Leave this classroom?', message: 'You can rejoin with a valid code.', label: 'Leave', job: async () => { await must(table('class_members').delete().eq('class_id', room.id).eq('user_id', user!.id)); navigate('/myclass') } })}>Leave classroom</button>
          )}
        </div>
      )}

      {adding && (
        <Modal title="Upload lesson" onClose={() => setAdding(false)}>
          <form className="space-y-3" onSubmit={submitLesson}>
            <input name="title" className="field" required maxLength={120} placeholder="Lesson title" aria-label="Lesson title" />
            <textarea name="description" className="field" rows={3} placeholder="Description" aria-label="Description" />
            <input name="file" type="file" className="field" aria-label="File (up to 20 MB)" />
            <button className="btn-primary w-full" disabled={run.isPending}>{run.isPending && <Spinner />} Add lesson</button>
          </form>
        </Modal>
      )}
      {editing && (
        <Modal title={`Edit ${editing.kind}`} onClose={() => setEditing(undefined)}>
          <form className="space-y-3" onSubmit={submitEdit}>
            {editing.kind === 'subject' ? <input name="name" className="field" required maxLength={80} aria-label="Name" defaultValue={editing.row.name} /> : <>
              <input name="title" className="field" required maxLength={120} aria-label="Title" defaultValue={editing.row.title} />
              <textarea name="description" className="field" rows={3} aria-label="Description" defaultValue={editing.row.description} />
            </>}
            <button className="btn-primary w-full" disabled={run.isPending}>Save</button>
          </form>
        </Modal>
      )}
      {confirm && <ConfirmDialog title={confirm.title} message={confirm.message} confirmLabel={confirm.label} busy={run.isPending}
        onClose={() => setConfirm(undefined)} onConfirm={() => run.mutate(confirm.job, { onSuccess: () => setConfirm(undefined) })} />}
    </>
  )
}
