import { useEffect, useRef, type ReactNode } from 'react'
import { LoaderCircle, X } from 'lucide-react'

export const Spinner = ({ className = 'size-4' }: { className?: string }) => (
  <LoaderCircle className={`animate-spin ${className}`} aria-label="Loading" />
)

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="modal" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="flex items-center justify-between gap-3 px-5 pt-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X className="size-5" /></button>
      </div>
      <div className="px-5 pt-2 pb-5">{children}</div>
    </dialog>
  )
}

export function ConfirmDialog(props: {
  title: string; message: string; confirmLabel?: string; busy?: boolean; onConfirm: () => void; onClose: () => void
}) {
  return (
    <Modal title={props.title} onClose={props.onClose}>
      <p className="text-sm leading-relaxed text-muted">{props.message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-secondary" onClick={props.onClose}>Cancel</button>
        <button className="btn-danger" disabled={props.busy} onClick={props.onConfirm}>
          {props.busy && <Spinner />} {props.confirmLabel ?? 'Delete'}
        </button>
      </div>
    </Modal>
  )
}

export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="col-span-full py-12 text-center">
      <h3 className="section-title">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-[13px] text-muted">{text}</p>
      {children && <div className="mt-4 flex justify-center">{children}</div>}
    </div>
  )
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState title="Couldn't load this" text="Check your internet connection and try again.">
      <button className="btn-primary" onClick={onRetry}>Try again</button>
    </EmptyState>
  )
}

export const Skeletons = ({ count = 3, className = 'h-40' }: { count?: number; className?: string }) => (
  <>{Array.from({ length: count }, (_, i) => <div key={i} className={`skeleton ${className}`} />)}</>
)

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex min-h-9 flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl break-words">{title}</h1>
        {subtitle && <p className="text-[13px] break-words text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}
