import { Link } from 'react-router-dom'
import { FileQuestion } from 'lucide-react'
import { EmptyState } from '../components/ui'

export function NotFound({ what = 'page' }: { what?: string }) {
  return (
    <EmptyState icon={FileQuestion} title={`This ${what} doesn't exist`} text="It may have been deleted, or the link is wrong.">
      <Link to="/" className="btn-primary">Go to dashboard</Link>
    </EmptyState>
  )
}
