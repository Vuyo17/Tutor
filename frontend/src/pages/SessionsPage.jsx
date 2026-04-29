import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'

import {
  createSession,
  deleteSession,
  getSessions,
  updateSession,
} from '../services/sessions.js'
import { useToast } from '../components/ToastCenter.jsx'

import './SessionsPage.css'

const emptyForm = {
  subject: '',
  scheduledAt: '',
  description: '',
  price: '0',
  durationMinutes: '60',
}

const STUDENT_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Sessions', to: '/sessions' },
  { label: 'Calendar', to: '/calendar' },
  { label: 'Messages', to: '/messages' },
  { label: 'Recordings', to: '/recordings' },
]

const TUTOR_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Sessions', to: '/sessions' },
  { label: 'Calendar', to: '/calendar' },
  { label: 'Messages', to: '/messages' },
  { label: 'Recordings', to: '/recordings' },
]
const FILTER_TABS = ['All', 'Upcoming', 'Live now', 'Completed', 'Cancelled']

function getInitials(name) {
  return (name || '')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function toDate(value) {
  const parsedDate = new Date(value)
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate
}

function formatTime(value) {
  const date = toDate(value)
  return date ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '--:--'
}

function formatMonthLabel(value) {
  const date = toDate(value)
  return date ? date.toLocaleDateString([], { month: 'short' }).toUpperCase() : '--'
}

function formatDayLabel(value) {
  const date = toDate(value)
  return date ? String(date.getDate()).padStart(2, '0') : '--'
}

function getSessionState(session, now) {
  const sessionDate = toDate(session.scheduledAt)
  if (!sessionDate) {
    return 'cancelled'
  }

  if (session.liveSession?.startedAt) {
    return 'live now'
  }

  if (sessionDate > now) {
    return 'upcoming'
  }

  return 'completed'
}

function SessionsPage({ currentUser }) {
  const navigate = useNavigate()
  const { pushToast } = useToast()
  const [sessions, setSessions] = useState([])
  const [formValues, setFormValues] = useState(emptyForm)
  const [editingSessionId, setEditingSessionId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('All')
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')

    try {
      const sessionsResult = await getSessions()
      setSessions(sessionsResult)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const updateField = (fieldName, value) => {
    setFormValues((currentValues) => ({
      ...currentValues,
      [fieldName]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')

    const payload = {
      ...formValues,
      tutorId: currentUser.id,
    }

    try {
      if (editingSessionId) {
        await updateSession(editingSessionId, { ...payload, actorId: currentUser.id })
      } else {
        await createSession(payload)
      }

      setFormValues(emptyForm)
      setEditingSessionId(null)
      setShowForm(false)
      await loadData()
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const beginEditing = (session) => {
    setEditingSessionId(session.id)
    setShowForm(true)
    setFormValues({
      subject: session.subject,
      scheduledAt: session.scheduledAt.slice(0, 16),
      description: session.description,
      price: String(session.price ?? 0),
      durationMinutes: String(session.durationMinutes ?? 60),
    })
  }

  const handleDelete = async (sessionId) => {
    try {
      await deleteSession(sessionId, currentUser.id)
      await loadData()
    } catch (error) {
      setErrorMessage(error.message)
    }
  }

  const navItems = currentUser.role === 'tutor' ? TUTOR_NAV_ITEMS : STUDENT_NAV_ITEMS

  const roleScopedSessions = useMemo(() => {
    if (currentUser.role === 'tutor') {
      return sessions.filter((session) => session.tutorId === currentUser.id)
    }

    return sessions.filter((session) => !session.booking || session.booking.studentId === currentUser.id)
  }, [currentUser.id, currentUser.role, sessions])

  const now = new Date()

  const subjects = useMemo(() => {
    const uniqueSubjects = new Set(roleScopedSessions.map((session) => session.subject))
    return [...uniqueSubjects].sort((a, b) => a.localeCompare(b))
  }, [roleScopedSessions])

  const monthOptions = useMemo(() => {
    const uniqueMonths = new Set(
      roleScopedSessions
        .map((session) => toDate(session.scheduledAt))
        .filter(Boolean)
        .map((date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`),
    )
    return [...uniqueMonths].sort()
  }, [roleScopedSessions])

  const filteredSessions = roleScopedSessions
    .filter((session) => (subjectFilter === 'all' ? true : session.subject === subjectFilter))
    .filter((session) => {
      if (monthFilter === 'all') {
        return true
      }

      const date = toDate(session.scheduledAt)
      if (!date) {
        return false
      }

      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      return key === monthFilter
    })
    .filter((session) => {
      if (statusFilter === 'All') {
        return true
      }

      return getSessionState(session, now) === statusFilter.toLowerCase()
    })
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))

  const liveSession = filteredSessions.find((session) => getSessionState(session, now) === 'live now')
  const upcomingSessions = filteredSessions.filter((session) => getSessionState(session, now) === 'upcoming')
  const completedSessions = filteredSessions.filter((session) => getSessionState(session, now) === 'completed')

  const avatarInitials = getInitials(currentUser.name)

  return (
    <section className="sessions-page">
      <header className="sessions-topbar">
        <div className="sessions-brand-block">
          <div className="sessions-brand-mark">T</div>
          <strong>TutorHub</strong>
        </div>

        <nav className="sessions-nav" aria-label="Sessions navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              className={({ isActive }) => (isActive ? 'is-active' : '')}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <button
          className="sessions-avatar"
          type="button"
          title="Back to dashboard"
          onClick={() => navigate('/dashboard')}
        >
          {avatarInitials}
        </button>
      </header>

      <div className="sessions-body">
        <header className="sessions-heading-row">
          <div>
            <h1>Sessions</h1>
            <p>{currentUser.role === 'tutor' ? 'Create and manage all your tutoring sessions.' : 'All your tutoring sessions in one place'}</p>
          </div>
          {currentUser.role === 'tutor' ? (
            <button
              className="sessions-primary-button"
              type="button"
              onClick={() => {
                if (showForm && editingSessionId) {
                  setEditingSessionId(null)
                  setFormValues(emptyForm)
                }
                setShowForm((current) => !current)
              }}
            >
              {showForm ? 'Close editor' : 'Create session'}
            </button>
          ) : (
            <button
              className="sessions-primary-button"
              type="button"
              onClick={() => {
                navigate('/calendar')
                pushToast({
                  kind: 'info',
                  title: 'Request flow',
                  message: 'Use Calendar to pick an open slot and book instantly.',
                })
              }}
            >
              Request session
            </button>
          )}
        </header>

        {errorMessage ? <div className="sessions-error">{errorMessage}</div> : null}

        {currentUser.role === 'tutor' && showForm ? (
          <form className="sessions-editor" onSubmit={handleSubmit}>
            <div className="sessions-editor-header">
              <h2>{editingSessionId ? 'Edit session' : 'Create session'}</h2>
              {editingSessionId ? (
                <button
                  className="sessions-text-button"
                  type="button"
                  onClick={() => {
                    setEditingSessionId(null)
                    setFormValues(emptyForm)
                  }}
                >
                  Cancel editing
                </button>
              ) : null}
            </div>

            <div className="sessions-editor-grid">
              <input className="sessions-input" placeholder="Subject" value={formValues.subject} onChange={(event) => updateField('subject', event.target.value)} required />
              <input className="sessions-input" type="datetime-local" value={formValues.scheduledAt} onChange={(event) => updateField('scheduledAt', event.target.value)} required />
              <input className="sessions-input" type="number" min="0" step="1" placeholder="Price" value={formValues.price} onChange={(event) => updateField('price', event.target.value)} />
              <input className="sessions-input" type="number" min="15" step="15" placeholder="Duration (minutes)" value={formValues.durationMinutes} onChange={(event) => updateField('durationMinutes', event.target.value)} />
            </div>

            <textarea className="sessions-textarea" placeholder="Describe what students will learn" value={formValues.description} onChange={(event) => updateField('description', event.target.value)} required />

            <button className="sessions-primary-button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editingSessionId ? 'Update session' : 'Publish session'}
            </button>
          </form>
        ) : null}

        <section className="sessions-filter-card">
          <div className="sessions-filter-tabs">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                className={tab === statusFilter ? 'is-active' : ''}
                onClick={() => setStatusFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="sessions-filter-selects">
            <select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}>
              <option value="all">All subjects</option>
              {subjects.map((subject) => (
                <option key={subject} value={subject}>{subject}</option>
              ))}
            </select>

            <select value={monthFilter} onChange={(event) => setMonthFilter(event.target.value)}>
              <option value="all">This month</option>
              {monthOptions.map((month) => (
                <option key={month} value={month}>{month}</option>
              ))}
            </select>
          </div>
        </section>

        {isLoading ? <section className="sessions-empty-card"><p>Loading sessions...</p></section> : null}

        {!isLoading ? (
          <>
            {liveSession ? (
              <section className="sessions-live-card">
                <div>
                  <span>LIVE NOW</span>
                  <h2>{liveSession.subject} with {liveSession.tutor?.name || 'Tutor'}</h2>
                  <p>Started {formatTime(liveSession.liveSession?.startedAt || liveSession.scheduledAt)} · {liveSession.durationMinutes} min in</p>
                </div>

                <Link
                  className="sessions-primary-button"
                  to={
                    currentUser.role === 'tutor' || liveSession.booking?.studentId === currentUser.id
                      ? `/sessions/${liveSession.id}/live`
                      : `/sessions/${liveSession.id}`
                  }
                >
                  Join now
                </Link>
              </section>
            ) : null}

            <section className="sessions-list-block">
              <header>
                <h3>UPCOMING · {upcomingSessions.length}</h3>
              </header>
              {upcomingSessions.length === 0 ? <div className="sessions-empty-row">No upcoming sessions.</div> : null}
              {upcomingSessions.map((session) => (
                <article className="sessions-list-row" key={session.id}>
                  <div className="sessions-date-tile">
                    <span>{formatMonthLabel(session.scheduledAt)}</span>
                    <strong>{formatDayLabel(session.scheduledAt)}</strong>
                  </div>

                  <div className="sessions-row-content">
                    <h4>{session.subject}</h4>
                    <p>{formatTime(session.scheduledAt)} · {session.durationMinutes} min · with {session.tutor?.name || 'Tutor'}</p>
                  </div>

                  <div className="sessions-row-actions">
                    <span className={`sessions-status ${session.booking ? 'is-confirmed' : 'is-pending'}`}>
                      {session.booking ? 'Confirmed' : 'Pending'}
                    </span>
                    <Link className="sessions-outline-button" to={`/sessions/${session.id}`}>Details</Link>
                    {currentUser.role === 'tutor' && session.tutorId === currentUser.id ? (
                      <>
                        <button className="sessions-text-button" type="button" onClick={() => beginEditing(session)}>Edit</button>
                        <button className="sessions-text-button" type="button" onClick={() => handleDelete(session.id)}>Delete</button>
                      </>
                    ) : null}
                  </div>
                </article>
              ))}
            </section>

            <section className="sessions-list-block">
              <header>
                <h3>RECENTLY COMPLETED</h3>
              </header>
              {completedSessions.length === 0 ? <div className="sessions-empty-row">No completed sessions yet.</div> : null}
              {completedSessions.map((session) => (
                <article className="sessions-list-row" key={session.id}>
                  <div className="sessions-date-tile">
                    <span>{formatMonthLabel(session.scheduledAt)}</span>
                    <strong>{formatDayLabel(session.scheduledAt)}</strong>
                  </div>

                  <div className="sessions-row-content">
                    <h4>{session.subject}</h4>
                    <p>{formatTime(session.scheduledAt)} · {session.durationMinutes} min · with {session.tutor?.name || 'Tutor'}</p>
                  </div>

                  <div className="sessions-row-actions">
                    <div className="sessions-rating-block">
                      <span>Rating</span>
                      <strong>{session.tutor?.averageRating || 0}</strong>
                    </div>
                    <Link className="sessions-outline-button" to={`/sessions/${session.id}`}>Recap</Link>
                  </div>
                </article>
              ))}
            </section>

            {filteredSessions.length === 0 ? (
              <section className="sessions-empty-card">
                <p>No sessions match the current filters.</p>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  )
}

export default SessionsPage
