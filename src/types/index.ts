export interface Profile { id: string; email: string | null; created_at: string }

export interface Subject {
  id: string
  user_id: string
  name: string
  description: string | null
  color: string
  icon: string
  created_at: string
  updated_at: string
  last_opened_at: string | null
}
export type SubjectWithCount = Subject & { lesson_count: number }
export type SubjectInput = Pick<Subject, 'name' | 'description' | 'color' | 'icon'>

export interface Lesson {
  id: string
  subject_id: string
  user_id: string
  title: string
  description: string | null
  lesson_date: string
  created_at: string
  updated_at: string
}
export interface LessonImage {
  id: string
  lesson_id: string
  subject_id: string
  user_id: string
  storage_path: string
  file_name: string
  display_order: number
  category?: 'sketch' | 'normal' | 'homework'
  created_at: string
}
export type LessonSummary = Lesson & {
  image_count: number
  cover_path: string | null
  subject: Pick<Subject, 'id' | 'name' | 'color' | 'icon'>
}
export type LessonInput = Pick<Lesson, 'title' | 'description' | 'lesson_date'>
