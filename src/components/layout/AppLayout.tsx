import { ThemeToggle } from './ThemeToggle'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { BookMarked, House, LibraryBig, ListChecks, NotebookPen, Search, UploadCloud, Users } from 'lucide-react'
import { useUploads } from '../../context/UploadContext'
import { useAuth } from '../../context/AuthContext'
import { useRealtimeSync } from '../../hooks/useRealtimeSync'
import { flushStorageCleanup } from '../../api/storage'
import { plural } from '../../lib/format'
import { useSubjects } from '../../hooks/queries'
import { colorOf } from '../../lib/subjectStyles'
import { useReminderAlerts } from '../planner/useReminderAlerts'

const NAV = [
  { to: '/', label: 'Home', icon: House },
  { to: '/subjects', label: 'My Subjects', icon: LibraryBig },
  { to: '/homework', label: 'Homework', icon: ListChecks },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/myclass', label: 'MyClass', icon: Users },
]

const Logo = () => (
  <Link to="/" className="flex items-center gap-2.5">
    <span className="grid size-8 place-items-center rounded-lg bg-ink text-paper"><BookMarked className="size-4" /></span>
    <span className="font-display text-lg font-semibold">ClassLog</span>
  </Link>
)

function SearchBar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [value, setValue] = useState(params.get('q') ?? '')

  useEffect(() => { if (pathname !== '/search') setValue('') }, [pathname])

  const go = (q: string, replace: boolean) => navigate(`/search?q=${encodeURIComponent(q)}`, { replace })
  return (
    <form role="search" className="relative w-full max-w-md" onSubmit={(e: FormEvent) => { e.preventDefault(); go(value, true) }}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
      <input
        type="search" className="field pl-10" placeholder="Search subjects and lessons" aria-label="Search subjects and lessons"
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
  const { data: subjects } = useSubjects()
  const reminders = useReminderAlerts()
  useEffect(() => { void flushStorageCleanup() }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  const uploading = items.filter((i) => i.status === 'queued' || i.status === 'uploading')

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-surface/55 p-3 backdrop-blur-2xl lg:flex">
        <div className="px-2 py-2"><Logo /></div>
        <nav className="mt-6 space-y-1" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
              `flex min-h-9 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition ${
                isActive ? 'bg-surface text-ink shadow-card' : 'text-muted hover:bg-black/5 hover:text-ink'}`}>
              <Icon className="size-4" /> {label}
              {to === '/' && reminders > 0 && <span className="ml-auto rounded-full bg-red-600 px-1.5 text-[11px] text-white">{reminders}</span>}
            </NavLink>
          ))}
        </nav>
        {!!subjects?.length && (
          <nav aria-label="Notebooks" className="mt-6 min-h-0 overflow-y-auto">
            <p className="eyebrow mb-1 px-3">Notebooks</p>
            {subjects.map((s) => (
              <NavLink key={s.id} to={`/subjects/${s.id}`} className={({ isActive }) =>
                `flex min-h-9 items-center gap-3 rounded-lg px-3 text-[13px] transition ${isActive ? 'bg-surface font-semibold shadow-card' : 'text-ink/75 hover:bg-black/5'}`}>
                <span className="h-4 w-1 shrink-0 rounded-full" style={{ background: colorOf(s.color).solid }} />
                <span className="truncate">{s.name}</span>
              </NavLink>
            ))}
          </nav>
        )}
        <p className="mt-auto truncate px-3 text-xs text-muted">{user!.email}</p>
      </aside>

      <header className="sticky top-0 z-20 border-b border-line bg-paper/70 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-8">
          <div className="lg:hidden"><Logo /></div>
          <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1"><SearchBar /></div>
          <ThemeToggle />
          <Link to="/settings" aria-label="Account settings"
            className="grid size-10 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand uppercase">
            {user!.email?.[0] ?? '?'}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-8 pb-32 sm:px-8 lg:pb-16">
        <Outlet />
      </main>

      {uploading.length > 0 && (
        <Link to={`/lessons/${uploading[0].lessonId}`} role="status"
          className="fixed right-4 bottom-24 z-30 flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-medium text-white shadow-lift lg:bottom-6">
          <UploadCloud className="size-4 animate-pulse" /> Uploading {plural(uploading.length, 'photo')}
        </Link>
      )}

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
            `flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-brand' : 'text-muted'}`}>
            <Icon className="size-[18px]" /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
