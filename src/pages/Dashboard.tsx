import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Plus } from 'lucide-react'
import { isReminding, useItems, type Kind } from '../api/planner'
import { useAuth } from '../context/AuthContext'
import { useSubjects } from '../hooks/queries'
import { colorOf } from '../lib/subjectStyles'
import { today } from '../lib/format'
import { CalendarView } from '../components/planner/CalendarView'
import { ItemForm, ItemList } from '../components/planner/Items'
import { SubjectForm } from '../components/subjects/SubjectForm'

export function Dashboard() {
  const { user } = useAuth()
  const { data = [] } = useItems()
  const { data: subjects = [] } = useSubjects()
  const [adding, setAdding] = useState<Kind | 'subject'>()
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'denied'))
  const hour = new Date().getHours()
  const name = user?.email?.split('@')[0]
  const upcoming = (kind: Kind) => data.filter((i) => i.kind === kind && !i.done && i.due_date >= today()).slice(0, 4)
  const panel = 'card px-4 py-3'

  return (
    <>
      <header className="mb-6 rounded-2xl bg-gradient-to-br from-[#15161b] via-[#1d2150] to-[#2a3fbf] p-6 text-white sm:p-8">
        <p className="text-xs font-semibold tracking-widest text-white/60 uppercase">{new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1 className="mt-1 text-3xl font-medium break-words">Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {name}.</h1>
        <div className="mt-5 flex flex-wrap gap-2">
          {([['test', 'Add test'], ['homework', 'Add homework'], ['subject', 'New subject']] as const).map(([k, label]) => (
            <button key={k} className="btn bg-white/10 text-white hover:bg-white/20" onClick={() => setAdding(k)}><Plus className="size-4" /> {label}</button>
          ))}
        </div>
      </header>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-4">
          <CalendarView />
          <section className={panel}>
            <div className="mb-2 flex items-baseline justify-between"><h2 className="text-base font-semibold">Your subjects</h2><Link to="/recent" className="text-xs font-semibold text-brand">Recent lessons</Link></div>
            <div className="flex flex-wrap gap-2">
              {subjects.map((s) => <Link key={s.id} to={`/subjects/${s.id}`} className="btn-secondary border-l-4" style={{ borderLeftColor: colorOf(s.color).solid }}>{s.name}</Link>)}
              {!subjects.length && <p className="text-sm text-muted">No subjects yet.</p>}
            </div>
          </section>
        </div>
        <div className="min-w-0 space-y-4">
          <section className={panel}>
            <h2 className="flex items-center gap-2 text-base font-semibold"><Bell className="size-4" /> Reminders</h2>
            <ItemList items={data.filter(isReminding)} empty="No reminders right now." />
            {permission === 'default' && <button className="btn-ghost -ml-3" onClick={() => void Notification.requestPermission().then(setPermission)}>Turn on browser alerts</button>}
          </section>
          <section className={panel}><h2 className="text-base font-semibold">Upcoming tests</h2><ItemList items={upcoming('test')} empty="No tests scheduled." /></section>
          <section className={panel}><h2 className="text-base font-semibold">Homework due</h2><ItemList items={upcoming('homework')} empty="You're all caught up." /></section>
        </div>
      </div>
      {adding === 'subject' ? <SubjectForm onClose={() => setAdding(undefined)} />
        : adding && <ItemForm item={{ kind: adding }} onClose={() => setAdding(undefined)} />}
    </>
  )
}
