import { MyClassPage } from './pages/MyClass'
import { ClassroomPage } from './pages/Classroom'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { UploadProvider } from './context/UploadContext'
import { AppLayout } from './components/layout/AppLayout'
import { AuthPage } from './pages/AuthPages'
import { Dashboard } from './pages/Dashboard'
import { Subjects } from './pages/Subjects'
import { SubjectNotebook } from './pages/SubjectNotebook'
import { LessonViewer } from './pages/LessonViewer'
import { Recent, SearchResults } from './pages/Lists'
import { Settings } from './pages/Settings'
import { NotFound } from './pages/NotFound'
import { Spinner } from './components/ui'

const MobileScanner = lazy(() => import('./components/scanner/MobileScanner'))

import { HomeworkPage } from './pages/Planner'
import { NotesPage } from './pages/Notes'

export default function App() {
  const { pathname } = useLocation()
  const { user, loading, recovering } = useAuth()

  // Public page: access is controlled by the QR token, not by a login
  if (pathname === '/scan') return <Suspense fallback={null}><MobileScanner /></Suspense>

  if (loading)
    return <div className="grid min-h-dvh place-items-center text-brand"><Spinner className="size-8" /></div>

  if (user && recovering) return <AuthPage mode="reset" />

  if (!user)
    return (
      <Routes>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
        <Route path="/forgot-password" element={<AuthPage key="forgot" mode="forgot" />} />
        <Route path="/reset-password" element={<Navigate to="/forgot-password" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )

  return (
    <UploadProvider key={user.id} userId={user.id}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="myclass" element={<MyClassPage />} />
          <Route path="myclass/:id" element={<ClassroomPage />} />
          <Route path="homework" element={<HomeworkPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="subjects" element={<Subjects />} />
          <Route path="subjects/:id" element={<SubjectNotebook />} />
          <Route path="lessons/:id" element={<LessonViewer />} />
          <Route path="recent" element={<Recent />} />
          <Route path="search" element={<SearchResults />} />
          <Route path="settings" element={<Settings />} />
          {['login', 'signup', 'forgot-password', 'reset-password'].map((p) => (
            <Route key={p} path={p} element={<Navigate to="/" replace />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </UploadProvider>
  )
}
