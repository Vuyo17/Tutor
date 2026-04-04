import { useEffect } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import MobileFrame from './components/MobileFrame.jsx'
import useLocalStorage from './hooks/useLocalStorage.js'
import ChatPage from './pages/ChatPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LiveSessionPage from './pages/LiveSessionPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import SessionDetailsPage from './pages/SessionDetailsPage.jsx'
import SessionsPage from './pages/SessionsPage.jsx'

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
  const [theme, setTheme] = useLocalStorage('tutorflow-theme', 'light')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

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
    <MobileFrame>
      <button
        className="theme-toggle"
        type="button"
        onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
      >
        {theme === 'light' ? 'Dark mode' : 'Light mode'}
      </button>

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
        <Route path="*" element={<Navigate to={currentUser ? '/dashboard' : '/login'} replace />} />
      </Routes>

      {currentUser ? (
        <nav className="bottom-nav" aria-label="Main navigation">
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/sessions">Sessions</NavLink>
          <NavLink to="/dashboard">Account</NavLink>
        </nav>
      ) : null}
    </MobileFrame>
  )
}

export default App
