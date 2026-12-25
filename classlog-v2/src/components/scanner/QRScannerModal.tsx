import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { CircleCheck, RefreshCw, ScanLine } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { scan } from '../../api/scanner'
import { publicUrl } from '../../lib/publicUrl'
import { errorMessage } from '../../lib/format'
import { Modal, Spinner } from '../ui'

interface Row { status: string; uploaded: number; total: number; expires_at: string }

export function ScanPanel({ lessonId, subject, title, onClose, doneLabel = 'View lesson' }: { lessonId: string; subject: string; title: string; onClose: () => void; doneLabel?: string }) {
  const [session, setSession] = useState<{ id: string; qr: string; expiresAt: string }>()
  const [row, setRow] = useState<Row>()
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())
  const client = useQueryClient()

  const create = useCallback(async () => {
    setSession(undefined); setRow(undefined); setError('')
    try {
      const s = await scan<{ id: string; token: string; expiresAt: string }>('create', { lessonId })
      const qr = await QRCode.toDataURL(`${publicUrl()}/scan#${s.token}`, { width: 640, margin: 1, color: { dark: '#1c1b29' } })
      setSession({ ...s, qr })
    } catch (e) { setError(errorMessage(e)) }
  }, [lessonId])
  useEffect(() => { void create() }, [create])

  // Realtime, with a slow poll in case the socket drops
  useEffect(() => {
    if (!session) return
    let live = true
    const read = async () => {
      const { data } = await supabase.from('scan_sessions').select('status,uploaded,total,expires_at').eq('id', session.id).maybeSingle()
      if (!live || !data) return
      setRow(data as Row); setNow(Date.now())
      void client.invalidateQueries({ queryKey: ['images', lessonId] })
    }
    const channel = supabase.channel(`scan-${session.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'scan_sessions', filter: `id=eq.${session.id}` }, () => void read())
      .subscribe()
    const timer = window.setInterval(() => { setNow(Date.now()); void read() }, 4000)
    return () => { live = false; window.clearInterval(timer); void supabase.removeChannel(channel) }
  }, [session, client, lessonId])

  const done = row?.status === 'done'
  const expired = !done && !!session && now > Date.parse(row?.expires_at ?? session.expiresAt)
  const status = expired ? 'Code expired' : row?.status === 'uploading' ? `Uploading ${row.uploaded} of ${row.total}`
    : row?.status === 'connected' ? 'Phone connected' : 'Waiting for your phone'
  const close = () => {
    if (session && !done) void scan('cancel', { id: session.id }).catch(() => {})
    onClose()
  }

  return (
    <Modal title="Scan with phone" onClose={close}>
      <p className="truncate text-sm text-muted">{subject} · {title}</p>
      {done ? (
        <div className="animate-rise py-10 text-center" role="status">
          <CircleCheck className="mx-auto size-20 text-emerald-600" />
          <p className="mt-4 font-display text-2xl">{row.uploaded} {row.uploaded === 1 ? 'page' : 'pages'} added</p>
          <button className="btn-primary mt-6" onClick={onClose}>{doneLabel}</button>
        </div>
      ) : (
        <div className="text-center">
          <div className="mx-auto my-4 grid aspect-square w-full max-w-72 place-items-center rounded-3xl border border-line bg-white p-3 shadow-card">
            {error ? <p className="text-sm text-red-600">{error}</p> : session
              ? <img src={session.qr} alt="QR code for phone upload" className={expired ? 'opacity-10' : 'animate-rise'} />
              : <Spinner className="size-8" />}
          </div>
          <p className="text-sm">Scan this code with your phone to start uploading.</p>
          <p role="status" className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand">
            <span className={`size-2 rounded-full ${expired ? 'bg-red-500' : row && row.status !== 'waiting' ? 'bg-emerald-500' : 'animate-pulse bg-amber-500'}`} />{status}
          </p>
          {row?.status === 'uploading' && <progress className="mt-3 w-full accent-brand" value={row.uploaded} max={row.total} />}
          <div className="mt-5 flex justify-center gap-2">
            <button className="btn-secondary" onClick={close}>Cancel</button>
            <button className="btn-primary" onClick={() => { if (session) void scan('cancel', { id: session.id }).catch(() => {}); void create() }}>
              <RefreshCw className="size-4" /> New code
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

export function ScanButton(props: { lessonId: string; subject: string; title: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}><ScanLine className="size-4" /> Scan with phone</button>
      {open && <ScanPanel {...props} onClose={() => setOpen(false)} />}
    </>
  )
}
