import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { House, LibraryBig, ListChecks, NotebookPen, Search, Settings, UploadCloud, Users } from 'lucide-react'
import { useUploads } from '../../context/UploadContext'
import { useAuth } from '../../context/AuthContext'
import { useRealtimeSync } from '../../hooks/useRealtimeSync'
import { flushStorageCleanup } from '../../api/storage'
import { plural } from '../../lib/format'
import { useReminderAlerts } from '../planner/useReminderAlerts'

const NAV = [
  { to: '/', label: 'Home', icon: House },
  { to: '/subjects', label: 'My Subjects', icon: LibraryBig },
  { to: '/homework', label: 'Homework', icon: ListChecks },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/myclass', label: 'MyClass', icon: Users },
]

const Logo = () => <Link to="/" className="text-[15px] font-semibold tracking-tight">ClassLog</Link>

function SearchBar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [value, setValue] = useState(params.get('q') ?? '')

  useEffect(() => { if (pathname !== '/search') setValue('') }, [pathname])

  const go = (q: string, replace: boolean) => navigate(`/search?q=${encodeURIComponent(q)}`, { replace })
  return (
    <form role="search" className="relative w-full max-w-xs" onSubmit={(e: FormEvent) => { e.preventDefault(); go(value, true) }}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <input
        type="search" className="field pl-9" placeholder="Search" aria-label="Search subjects and lessons"
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          if (e.target.value) go(e.target.value, pathname === '/search')
          else if (pathname === '/search') go('', true)
        }}
      />
    </form>
  )
}

export function AppLayout() {
  const { user } = useAuth()
  const { items } = useUploads()
  const { pathname } = useLocation()
  useRealtimeSync(user!.id)
  const reminders = useReminderAlerts()
  useEffect(() => { void flushStorageCleanup() }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  const uploading = items.filter((i) => i.status === 'queued' || i.status === 'uploading')

  return (
    <div className="min-h-dvh lg:pl-52">
      <aside className="fixed inset-y-0 left-0 hidden w-52 flex-col border-r border-line p-3 lg:flex">
        <div className="px-2.5 py-2"><Logo /></div>
        <nav className="mt-4 flex flex-1 flex-col gap-0.5" aria-label="Main">
          {[...NAV, { to: '/settings', label: 'Settings', icon: Settings }].map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
              `flex min-h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium ${to === '/settings' ? 'mt-auto' : ''} ${
                isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-ink/5 hover:text-ink'}`}>
              <Icon className="size-4" /> {label}
              {to === '/' && reminders > 0 && <span className="ml-auto text-xs text-danger" aria-label={`${reminders} reminders`}>{reminders}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>

      <header className="sticky top-0 z-20 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2 sm:px-8">
          <div className="lg:hidden"><Logo /></div>
          <SearchBar />
          <Link to="/settings" aria-label="Settings" className="icon-btn lg:hidden"><Settings className="size-4" /></Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6 pb-28 sm:px-8 lg:pb-12">
        <Outlet />
      </main>

      {uploading.length > 0 && (
        <Link to={`/lessons/${uploading[0].lessonId}`} role="status"
          className="fixed right-4 bottom-24 z-30 flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-medium text-white shadow-lift lg:bottom-6">
          <UploadCloud className="size-4 animate-pulse" /> Uploading {plural(uploading.length, 'photo')}
        </Link>
      )}

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
            `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-brand' : 'text-muted'}`}>
            <Icon className="size-[18px]" /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
