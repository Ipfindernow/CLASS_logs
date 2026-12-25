import type { LessonSummary } from '../../types'
import { useSignedUrls } from '../../hooks/queries'
import { LessonCard } from './LessonCard'

export function LessonList({ lessons, showSubject }: { lessons: LessonSummary[]; showSubject?: boolean }) {
  const { data: urls } = useSignedUrls(lessons.flatMap((l) => (l.cover_path ? [l.cover_path] : [])))
  return (
    <div className="grid gap-2 2xl:grid-cols-2">
      {lessons.map((lesson) => (
        <LessonCard key={lesson.id} lesson={lesson} showSubject={showSubject}
          coverUrl={lesson.cover_path ? urls?.[lesson.cover_path] : undefined} />
      ))}
    </div>
  )
}
