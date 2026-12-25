import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useItems, type Kind } from '../api/planner'
import { useAuth } from '../context/AuthContext'
import { today } from '../lib/format'
import { CalendarView } from '../components/planner/CalendarView'
import { ItemForm, ItemList } from '../components/planner/Items'
import { LoadError, PageHeader, Skeletons } from '../components/ui'

const LIMIT = 5

export function Dashboard() {
  const { user } = useAuth()
  const { data = [], isError, isPending, refetch } = useItems()
  const [adding, setAdding] = useState(false)
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'denied'))
  const hour = new Date().getHours()
  const name = user?.email?.split('@')[0]
  // Overdue homework stays in its list; past tests and events drop off.
  const open = (kind: Kind) => data.filter((i) => i.kind === kind && !i.done && (kind === 'homework' || i.due_date >= today()))
  const tests = open('test')
  const homework = open('homework')
  const events = open('event')

  return (
    <>
      <PageHeader title={`Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, ${name}`}
        subtitle={new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}>
        <button className="btn-primary" onClick={() => setAdding(true)}><Plus className="size-4" /> Add</button>
      </PageHeader>

      {isError ? <LoadError onRetry={() => refetch()} /> : (
        <div className="grid items-start gap-8 md:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
          <CalendarView />
          {isPending ? <div className="space-y-3"><Skeletons className="h-20" /></div> : (
            <div className="min-w-0 space-y-8">
              <section>
                <h2 className="section-title mb-2">Upcoming tests</h2>
                <ItemList items={tests.slice(0, LIMIT)} empty="No tests scheduled." />
              </section>
              <section>
                <div className="mb-2 flex items-baseline justify-between">
                  <h2 className="section-title">Homework</h2>
                  <Link to="/homework" className="text-xs text-brand hover:underline">{homework.length > LIMIT ? `View all ${homework.length}` : 'View all'}</Link>
                </div>
                <ItemList items={homework.slice(0, LIMIT)} empty="You're all caught up." />
              </section>
              {events.length > 0 && (
                <section>
                  <h2 className="section-title mb-2">Events</h2>
                  <ItemList items={events.slice(0, 3)} empty="" />
                </section>
              )}
              {permission === 'default' && (
                <button className="btn-ghost -ml-3" onClick={() => void Notification.requestPermission().then(setPermission)}>Turn on browser alerts</button>
              )}
            </div>
          )}
        </div>
      )}
      {adding && <ItemForm item={{ kind: 'homework' }} onClose={() => setAdding(false)} />}
    </>
  )
}
