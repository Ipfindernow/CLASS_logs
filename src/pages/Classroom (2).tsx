import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Download, FileText, Folder, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { addLesson, must, openFile, removeFiles, useRoom, useRooms, useRun, type ClassLesson, type ClassSubject, type Member, type Room } from '../api/classes'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { plural, timeAgo } from '../lib/format'
import { ConfirmDialog, EmptyState, LoadError, Modal, PageHeader, Skeletons, Spinner } from '../components/ui'
import { NotFound } from './NotFound'

type Dialog =
  | { kind: 'subject'; row?: ClassSubject }
  | { kind: 'lesson'; row?: ClassLesson }
type Confirm = { title: string; message: string; label: string; done: string; job: () => Promise<unknown> }
const PERMS = [['can_subjects', 'Create subjects'], ['can_upload', 'Upload lessons'], ['can_manage', 'Edit and delete']] as const
const TABS = ['Subjects', 'Members', 'Settings'] as const
const badge = 'rounded-full px-2 py-0.5 text-[11px] font-medium'

export function ClassroomPage() {
  const { id = '' } = useParams()
  const rooms = useRooms()
  const room = rooms.data?.find((r) => r.id === id)
  if (rooms.isError) return <LoadError onRetry={() => rooms.refetch()} />
  if (rooms.isPending) return <Skeletons count={3} className="mb-2 h-14" />
  return room ? <Classroom key={id} room={room} rooms={rooms.data} /> : <NotFound what="classroom" />
}

/** What a member may do, shown as colored labels. */
function Role({ member }: { member: Member }) {
  if (member.is_admin) return <span className={`${badge} bg-brand-soft text-brand`}>Administrator</span>
  const granted = PERMS.filter(([key]) => member[key])
  if (!granted.length) return <span className={`${badge} bg-ink/5 text-muted`}>View only</span>
  return <>{granted.map(([key, label]) => <span key={key} className={`${badge} bg-ok-soft text-ok`}>{label}</span>)}</>
}

function Classroom({ room, rooms }: { room: Room; rooms: Room[] }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, isError, refetch } = useRoom(room.id)
  const run = useRun()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Subjects')
  const [params, setParams] = useSearchParams() // the open subject survives a refresh
  const [dialog, setDialog] = useState<Dialog>()
  const [confirm, setConfirm] = useState<Confirm>()
  if (isError) return <LoadError onRetry={() => refetch()} />
  if (!data) return <Skeletons count={3} className="mb-2 h-14" />

  const me = data.members.find((m) => m.user_id === user!.id)
  const admin = !!me?.is_admin
  const canCreate = admin || !!me?.can_subjects
  const canUpload = admin || !!me?.can_upload
  const canManage = admin || !!me?.can_manage
  const subject = data.subjects.find((s) => s.id === params.get('subject'))
  const lessons = data.lessons.filter((l) => l.subject_id === subject?.id)
  const openSubject = (id?: string) => setParams(id ? { subject: id } : {})

  /** Runs a change, then reports success. Errors are reported by useRun and leave the dialog open. */
  const act = (job: () => Promise<unknown>, done: string, then?: () => void) =>
    run.mutate(job, { onSuccess: () => { toast.success(done); then?.() } })
  const close = () => setDialog(undefined)

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (key: string) => String(f.get(key) ?? '').trim()
    if (dialog!.kind === 'subject') {
      const values = { name: text('name') }
      if (!values.name) return toast.error('Enter a subject name.')
      const row = dialog!.row
      act(() => must(row
        ? supabase.from('class_subjects').update(values).eq('id', row.id).select().single()
        : supabase.from('class_subjects').insert({ class_id: room.id, ...values }).select().single()),
      row ? 'Subject saved' : 'Subject added', close)
    } else {
      const values = { title: text('title'), description: text('description') }
      if (!values.title) return toast.error('Enter a lesson title.')
      const row = dialog!.row as ClassLesson | undefined
      const file = f.get('file') as File | null
      act(row
        ? () => must(supabase.from('class_lessons').update(values).eq('id', row.id).select().single())
        : () => addLesson(room.id, subject!.id, values.title, values.description, file?.size ? file : undefined),
      row ? 'Lesson saved' : 'Lesson added', close)
    }
  }

  const deleteSubject = (s: ClassSubject) => setConfirm({
    title: `Delete ${s.name}?`, message: 'Its lessons and files are deleted too.', label: 'Delete', done: 'Subject deleted',
    job: async () => {
      await removeFiles(data.lessons.filter((l) => l.subject_id === s.id))
      await must(supabase.from('class_subjects').delete().eq('id', s.id).select().single())
      if (params.get('subject') === s.id) openSubject()
    },
  })
  const deleteLesson = (l: ClassLesson) => setConfirm({
    title: 'Delete this lesson?', message: l.title, label: 'Delete', done: 'Lesson deleted',
    job: async () => {
      await removeFiles([l])
      await must(supabase.from('class_lessons').delete().eq('id', l.id).select().single())
    },
  })

  const actions = (name: string, onEdit: () => void, onDelete: () => void) => canManage && (
    <>
      <button className="icon-btn text-brand hover:bg-brand-soft hover:text-brand" aria-label={`Edit ${name}`} title="Edit" onClick={onEdit}><Pencil className="size-3.5" /></button>
      <button className="icon-btn text-danger hover:bg-danger-soft hover:text-danger" aria-label={`Delete ${name}`} title="Delete" onClick={onDelete}><Trash2 className="size-3.5" /></button>
    </>
  )
  const addSubject = canCreate && <button className="btn-primary" onClick={() => setDialog({ kind: 'subject' })}><Plus className="size-4" /> New subject</button>
  const addLessonButton = canUpload && <button className="btn-primary" onClick={() => setDialog({ kind: 'lesson' })}><Plus className="size-4" /> New lesson</button>

  return (
    <>
      <Link to="/myclass" className="btn-ghost -ml-3 mb-2 text-brand"><ArrowLeft className="size-4" /> MyClass</Link>
      <PageHeader title={room.name} subtitle={room.description || undefined}>
        {rooms.length > 1 && (
          <select className="field w-auto" aria-label="Switch classroom" value={room.id} onChange={(e) => navigate(`/myclass/${e.target.value}`)}>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
      </PageHeader>
      <div className="mb-5 flex gap-5 border-b border-line" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px min-h-11 border-b-2 text-[13px] font-medium sm:min-h-9 ${tab === t ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}{t === 'Members' && ` (${data.members.length})`}
          </button>
        ))}
      </div>

      {tab === 'Subjects' && !subject && (
        <section className="max-w-3xl">
          <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
            <h2 className="section-title">Subjects</h2>
            {addSubject}
          </div>
          {!data.subjects.length
            ? <EmptyState title="No subjects yet" text={canCreate ? 'Add the first subject, then put lessons in it.' : 'Subjects appear here once someone with permission adds them.'} />
            : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {data.subjects.map((s) => (
                  <li key={s.id} className="card flex min-h-14 items-center gap-1 pr-2 hover:border-brand/50">
                    <button className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 text-left" onClick={() => openSubject(s.id)}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Folder className="size-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{s.name}</span>
                        <span className="block text-xs text-muted">{plural(data.lessons.filter((l) => l.subject_id === s.id).length, 'lesson')}</span>
                      </span>
                      {!canManage && <ChevronRight className="size-4 shrink-0 text-brand" />}
                    </button>
                    {actions(s.name, () => setDialog({ kind: 'subject', row: s }), () => deleteSubject(s))}
                  </li>
                ))}
              </ul>
            )}
        </section>
      )}

      {tab === 'Subjects' && subject && (
        <section className="max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button className="icon-btn text-brand" aria-label="Back to subjects" onClick={() => openSubject()}><ArrowLeft className="size-4" /></button>
            <h2 className="section-title mr-auto min-w-0 truncate">{subject.name}</h2>
            {addLessonButton}
          </div>
          {!lessons.length
            ? <EmptyState title="No lessons yet" text={canUpload ? 'Add a lesson with notes or a file.' : 'Lessons appear here once someone with permission adds them.'} />
            : (
              <ul className="space-y-2">
                {lessons.map((l) => (
                  <li key={l.id} className="card flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><FileText className="size-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium break-words">{l.title}</p>
                      {l.description && <p className="text-[13px] break-words whitespace-pre-line text-muted">{l.description}</p>}
                      <p className="text-xs break-words text-muted">{l.uploader_name} · {timeAgo(l.created_at)}</p>
                      {l.file_path && (
                        <button className="mt-1 flex min-h-8 max-w-full items-center gap-1.5 text-xs font-medium text-brand hover:underline" aria-label={`Download ${l.file_name}`}
                          onClick={() => run.mutate(() => openFile(l))}>
                          <Download className="size-3.5 shrink-0" /><span className="truncate">{l.file_name}</span>
                        </button>
                      )}
                    </div>
                    <div className="flex">{actions(l.title, () => setDialog({ kind: 'lesson', row: l }), () => deleteLesson(l))}</div>
                  </li>
                ))}
              </ul>
            )}
        </section>
      )}

      {tab === 'Members' && (
        <ul className="rows max-w-3xl">
          {data.members.map((m) => (
            <li key={m.user_id} className="py-3 text-[13px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 truncate font-medium">{m.display_name}{m.user_id === user!.id && ' (you)'}</span>
                <Role member={m} />
                {admin && !m.is_admin && (
                  <button className="btn-remove ml-auto" onClick={() => setConfirm({ title: `Remove ${m.display_name}?`, message: 'They lose access. Make a new invitation code if they should not rejoin.', label: 'Remove', done: 'Member removed',
                    job: () => must(supabase.from('class_members').delete().eq('class_id', room.id).eq('user_id', m.user_id).select().single()) })}>Remove</button>
                )}
              </div>
              {admin && !m.is_admin && (
                <div className="flex flex-wrap gap-x-4">
                  {PERMS.map(([key, label]) => (
                    <label key={key} className="flex min-h-9 items-center gap-1.5 text-xs">
                      <input type="checkbox" className="size-4 accent-ok" checked={m[key]} disabled={run.isPending}
                        onChange={(e) => {
                          // read now: by the time the request runs, React has reset the box to its old value
                          const checked = e.target.checked
                          act(() => must(supabase.from('class_members').update({ [key]: checked }).eq('class_id', room.id).eq('user_id', m.user_id).select().single()), 'Permission saved')
                        }} />{label}
                    </label>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === 'Settings' && (
        <div className="max-w-md space-y-8">
          {admin ? <>
            <section>
              <h2 className="section-title">Invitation code</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="mr-auto font-mono text-lg tracking-[0.2em]">{data.code}</span>
                <button className="btn-info" onClick={() => navigator.clipboard.writeText(data.code!).then(() => toast.success('Code copied'), () => toast.error('Copy it by hand.'))}>Copy</button>
                <button className="btn-ghost" disabled={run.isPending} onClick={() => act(() => must(supabase.rpc('reset_class_code', { c: room.id })), 'New code created')}>New code</button>
              </div>
            </section>
            <form className="space-y-3" onSubmit={(e) => {
              e.preventDefault()
              const f = Object.fromEntries(new FormData(e.currentTarget))
              act(() => must(supabase.from('classrooms').update(f).eq('id', room.id).select().single()), 'Classroom saved')
            }}>
              <label className="label">Name<input name="name" className="field" required maxLength={80} defaultValue={room.name} /></label>
              <label className="label">Description<textarea name="description" className="field" defaultValue={room.description} /></label>
              <button className="btn-primary" disabled={run.isPending}>Save changes</button>
            </form>
            <button className="btn-remove -ml-3" onClick={() => setConfirm({ title: 'Delete this classroom?', message: 'All its subjects, lessons and files are deleted for everyone.', label: 'Delete', done: 'Classroom deleted',
              job: async () => { await removeFiles(data.lessons); await must(supabase.from('classrooms').delete().eq('id', room.id).select().single()); navigate('/myclass') } })}>Delete classroom</button>
          </> : (
            <button className="btn-remove -ml-3" onClick={() => setConfirm({ title: 'Leave this classroom?', message: 'You can rejoin with a valid code.', label: 'Leave', done: 'You left the classroom',
              job: async () => { await must(supabase.from('class_members').delete().eq('class_id', room.id).eq('user_id', user!.id).select().single()); navigate('/myclass') } })}>Leave classroom</button>
          )}
        </div>
      )}

      {dialog && (
        <Modal title={`${dialog.row ? 'Edit' : 'New'} ${dialog.kind}`} onClose={close}>
          <form className="space-y-3" onSubmit={submit}>
            {dialog.kind === 'subject'
              ? <label className="label">Name<input name="name" className="field" required autoFocus maxLength={80} defaultValue={dialog.row?.name} /></label>
              : <>
                <label className="label">Title<input name="title" className="field" required autoFocus maxLength={120} defaultValue={dialog.row?.title} /></label>
                <label className="label">Description (optional)<textarea name="description" className="field" rows={3} defaultValue={dialog.row?.description} /></label>
                {!dialog.row && <label className="label">File (optional, up to 20 MB)<input name="file" type="file" className="field" /></label>}
              </>}
            <button className="btn-primary w-full" disabled={run.isPending}>
              {run.isPending && <Spinner />} {run.isPending ? 'Saving…' : dialog.row ? 'Save changes' : `Add ${dialog.kind}`}
            </button>
          </form>
        </Modal>
      )}
      {confirm && <ConfirmDialog title={confirm.title} message={confirm.message} confirmLabel={confirm.label} busy={run.isPending}
        onClose={() => setConfirm(undefined)} onConfirm={() => act(confirm.job, confirm.done, () => setConfirm(undefined))} />}
    </>
  )
}
