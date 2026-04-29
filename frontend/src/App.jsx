import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { ToastProvider } from './components/ToastCenter.jsx'
import useLocalStorage from './hooks/useLocalStorage.js'
import CalendarPage from './pages/CalendarPage.jsx'
import ChatPage from './pages/ChatPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LiveSessionPage from './pages/LiveSessionPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import MessagesPage from './pages/MessagesPage.jsx'
import RecordingsPage from './pages/RecordingsPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import SessionDetailsPage from './pages/SessionDetailsPage.jsx'
import SessionsPage from './pages/SessionsPage.jsx'
import TutorProfilePage from './pages/TutorProfilePage.jsx'

function ProtectedRoute({ user, children }) {
  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}

function PublicRoute({ user, children }) {
  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

function App() {
  const [currentUser, setCurrentUser] = useLocalStorage('tutorflow-user', null)

  useEffect(() => {
    document.documentElement.dataset.theme = 'light'
  }, [])

  const handleAuthSuccess = (user) => {
    setCurrentUser(user)
  }

  const handleUserUpdated = (user) => {
    setCurrentUser(user)
  }

  const handleLogout = () => {
    setCurrentUser(null)
  }

  return (
    <ToastProvider currentUser={currentUser}>
      <div className="desktop-shell">
        <Routes>
        <Route
          path="/login"
          element={(
            <PublicRoute user={currentUser}>
              <LoginPage onLogin={handleAuthSuccess} />
            </PublicRoute>
          )}
        />
        <Route
          path="/register"
          element={(
            <PublicRoute user={currentUser}>
              <RegisterPage onRegister={handleAuthSuccess} />
            </PublicRoute>
          )}
        />
        <Route
          path="/dashboard"
          element={(
            <ProtectedRoute user={currentUser}>
              <DashboardPage currentUser={currentUser} onLogout={handleLogout} onUserUpdated={handleUserUpdated} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/sessions"
          element={(
            <ProtectedRoute user={currentUser}>
              <SessionsPage currentUser={currentUser} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/sessions/:sessionId"
          element={(
            <ProtectedRoute user={currentUser}>
              <SessionDetailsPage currentUser={currentUser} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/sessions/:sessionId/chat"
          element={(
            <ProtectedRoute user={currentUser}>
              <ChatPage currentUser={currentUser} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/sessions/:sessionId/live"
          element={(
            <ProtectedRoute user={currentUser}>
              <LiveSessionPage currentUser={currentUser} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/messages"
          element={(
            <ProtectedRoute user={currentUser}>
              <MessagesPage currentUser={currentUser} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/recordings"
          element={(
            <ProtectedRoute user={currentUser}>
              <RecordingsPage currentUser={currentUser} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/tutors/:tutorId"
          element={(
            <ProtectedRoute user={currentUser}>
              <TutorProfilePage currentUser={currentUser} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/calendar"
          element={(
            <ProtectedRoute user={currentUser}>
              <CalendarPage currentUser={currentUser} />
            </ProtectedRoute>
          )}
        />
        <Route path="*" element={<Navigate to={currentUser ? '/dashboard' : '/login'} replace />} />
        </Routes>
      </div>
    </ToastProvider>
  )
}

export default App
