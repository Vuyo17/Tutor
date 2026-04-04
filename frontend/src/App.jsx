import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import MobileFrame from './components/MobileFrame.jsx'
import ChatPage from './pages/ChatPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import SessionDetailsPage from './pages/SessionDetailsPage.jsx'
import SessionsPage from './pages/SessionsPage.jsx'

function App() {
  return (
    <MobileFrame>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/sessions" element={<SessionsPage />} />
        <Route path="/sessions/:sessionId" element={<SessionDetailsPage />} />
        <Route path="/sessions/:sessionId/chat" element={<ChatPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>

      <nav className="bottom-nav" aria-label="Main navigation">
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/sessions">Sessions</NavLink>
        <NavLink to="/login">Account</NavLink>
      </nav>
    </MobileFrame>
  )
}

export default App
