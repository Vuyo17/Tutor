import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { getBookings } from '../services/bookings.js'
import { dismissAllNotifications, dismissNotification, getNotifications } from '../services/notifications.js'
import { getSessions } from '../services/sessions.js'
import { getTutors } from '../services/users.js'

import './DashboardPage.css'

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
const STUDENT_ASSIGNMENTS = [
  { task: 'Integration practice set 4', subject: 'Calculus', due: 'Apr 27', status: 'Pending' },
  { task: "Newton's laws worksheet", subject: 'Physics', due: 'Apr 29', status: 'Pending' },
  { task: 'Quadratic equations quiz', subject: 'Algebra', due: 'Apr 18', status: 'Submitted' },
]

const STUDENT_ROLES = ['Grade 11', 'Grade 10', 'Grade 12']

function formatTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '--:--'
  }

  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatShortDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '--'
  }

  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function formatDayLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '--'
  }

  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  if (isToday) {
    return 'Today'
  }

  return date.toLocaleDateString([], { weekday: 'short' })
}

function getInitials(name) {
  return (name || '')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function isSameWeek(candidateDate, referenceDate) {
  const startOfWeek = new Date(referenceDate)
  startOfWeek.setHours(0, 0, 0, 0)
  startOfWeek.setDate(referenceDate.getDate() - referenceDate.getDay())

  const endOfWeek = new Date(startOfWeek)
  endOfWeek.setDate(startOfWeek.getDate() + 7)

  return candidateDate >= startOfWeek && candidateDate < endOfWeek
}

function DashboardPage({ currentUser, onLogout }) {
  const [bookings, setBookings] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [showNotifPanel, setShowNotifPanel] = useState(false)
  const [sessions, setSessions] = useState([])
  const [tutors, setTutors] = useState([])
  const [errorMessage, setErrorMessage] = useState('')
  const bellRef = useRef(null)

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [bookingResults, { notifications: notificationResults, unreadCount: unreadCountResult }, sessionResults, tutorResults] = await Promise.all([
          getBookings(currentUser.id, currentUser.role),
          getNotifications(currentUser.id, currentUser.role),
          getSessions(currentUser.role === 'tutor' ? { tutorId: currentUser.id } : {}),
          getTutors(),
        ])
        setBookings(bookingResults)
        setNotifications(notificationResults)
        setUnreadCount(unreadCountResult)
        setSessions(sessionResults)
        setTutors(tutorResults)
      } catch (error) {
        setErrorMessage(error.message)
      }
    }

    loadDashboard()
  }, [currentUser.id, currentUser.role])

  const dashboardSessions = useMemo(() => {
    if (currentUser.role === 'tutor') {
      return sessions
    }

    return bookings.map((booking) => booking.session)
  }, [bookings, currentUser.role, sessions])

  const sortedSessions = useMemo(
    () => [...dashboardSessions].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)),
    [dashboardSessions],
  )

  const now = new Date()
  const sessionsToday = sortedSessions.filter((session) => {
    const date = new Date(session.scheduledAt)
    return date.toDateString() === now.toDateString()
  })

  const sessionsThisWeek = sortedSessions.filter((session) => isSameWeek(new Date(session.scheduledAt), now))
  const hoursThisWeek = sessionsThisWeek.reduce((total, session) => total + ((session.durationMinutes || 60) / 60), 0)

  const upcomingSessions = sortedSessions.filter((session) => new Date(session.scheduledAt) >= now).slice(0, 3)

  const assignedStudents = useMemo(() => {
    if (currentUser.role !== 'tutor') {
      return []
    }

    const map = new Map()

    sessions.forEach((session, index) => {
      if (!session.booking?.studentId) {
        return
      }

      if (!map.has(session.booking.studentId)) {
        map.set(session.booking.studentId, {
          id: session.booking.studentId,
          name: session.booking.studentName,
          role: STUDENT_ROLES[index % STUDENT_ROLES.length],
          subject: session.subject,
          nextSession: session.scheduledAt,
        })
      }
    })

    return [...map.values()].slice(0, 4)
  }, [currentUser.role, sessions])

  const primaryTutor = useMemo(() => {
    const fromBookedSession = bookings.find((booking) => booking.session?.tutor)?.session?.tutor
    if (fromBookedSession) {
      return fromBookedSession
    }

    return tutors[0] || null
  }, [bookings, tutors])

  const tutorSubjects = useMemo(() => {
    if (!primaryTutor) {
      return 'General support'
    }

    const subjects = primaryTutor.subjects || []
    if (subjects.length > 0) {
      return subjects.join(', ')
    }

    return 'Algebra, Calculus'
  }, [primaryTutor])

  const studentStats = {
    sessionsCompleted: bookings.length,
    hoursStudied: (hoursThisWeek || 0).toFixed(1),
    averageGrade: 'B+',
    assignmentsDue: STUDENT_ASSIGNMENTS.filter((item) => item.status === 'Pending').length,
  }

  const tutorStats = {
    activeStudents: assignedStudents.length,
    sessionsToday: sessionsToday.length,
    hoursThisWeek: hoursThisWeek.toFixed(1),
    pendingReports: unreadCount,
  }

  const handleDismissNotif = async (notifId) => {
    await dismissNotification(currentUser.id, notifId)
    setNotifications((prev) => prev.filter((n) => n.id !== notifId))
    setUnreadCount((prev) => Math.max(0, prev - 1))
  }

  const handleDismissAll = async () => {
    await dismissAllNotifications(currentUser.id, currentUser.role)
    setNotifications([])
    setUnreadCount(0)
  }

  // Close notification panel on outside click
  useEffect(() => {
    if (!showNotifPanel) return
    const handler = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setShowNotifPanel(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showNotifPanel])

  const navItems = currentUser.role === 'tutor' ? TUTOR_NAV_ITEMS : STUDENT_NAV_ITEMS
  const avatarInitials = getInitials(currentUser.name)
  const topLine = currentUser.role === 'tutor'
    ? `You have ${assignedStudents.length} students assigned and ${sessionsToday.length} sessions today`
    : `You have ${sessionsToday.length} session${sessionsToday.length === 1 ? '' : 's'} today and ${sessionsThisWeek.length} this week`

  return (
    <section className="dashboard-page">
      <header className="dashboard-topbar">
        <div className="dashboard-brand-block">
          <div className="dashboard-brand-mark">T</div>
          <strong>TutorHub</strong>
          {currentUser.role === 'tutor' ? <span className="dashboard-role-pill">Tutor</span> : null}
        </div>

        <nav className="dashboard-nav" aria-label="Dashboard sections">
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

        <div className="dashboard-header-actions">
          <div className="notif-bell-wrap" ref={bellRef}>
            <button
              className="notif-bell-btn"
              type="button"
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              onClick={() => setShowNotifPanel((v) => !v)}
            >
              🔔
              {unreadCount > 0 && <span className="notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
            {showNotifPanel && (
              <div className="notif-panel">
                <div className="notif-panel-header">
                  <span>Notifications</span>
                  {notifications.length > 0 && (
                    <button className="notif-dismiss-all" type="button" onClick={handleDismissAll}>Clear all</button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="notif-empty">No new notifications</p>
                ) : (
                  <ul className="notif-list">
                    {notifications.map((n) => (
                      <li key={n.id} className="notif-item">
                        <span className="notif-icon">{n.type === 'booking' ? '📅' : '💬'}</span>
                        <div className="notif-content">
                          <span>{n.message}</span>
                          <time className="notif-time">{new Date(n.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</time>
                        </div>
                        <button
                          className="notif-dismiss"
                          type="button"
                          aria-label="Dismiss"
                          onClick={() => handleDismissNotif(n.id)}
                        >×</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button className="dashboard-avatar" type="button" onClick={onLogout} title="Log out">
            {avatarInitials}
          </button>
        </div>
      </header>

      <div className="dashboard-body">
        <header className="dashboard-heading">
          <h1>{currentUser.role === 'tutor' ? `Good afternoon, ${currentUser.name}` : `Welcome back, ${currentUser.name}`}</h1>
          <p>{topLine}</p>
        </header>

        {errorMessage ? <div className="dashboard-error">{errorMessage}</div> : null}

        <section className="dashboard-stat-grid">
          {currentUser.role === 'tutor' ? (
            <>
              <article className="dashboard-stat-card">
                <span>Active students</span>
                <strong>{tutorStats.activeStudents}</strong>
              </article>
              <article className="dashboard-stat-card">
                <span>Sessions today</span>
                <strong>{tutorStats.sessionsToday}</strong>
              </article>
              <article className="dashboard-stat-card">
                <span>Hours this week</span>
                <strong>{tutorStats.hoursThisWeek}</strong>
              </article>
              <article className="dashboard-stat-card">
                <span>Pending reports</span>
                <strong>{tutorStats.pendingReports}</strong>
              </article>
            </>
          ) : (
            <>
              <article className="dashboard-stat-card">
                <span>Sessions completed</span>
                <strong>{studentStats.sessionsCompleted}</strong>
              </article>
              <article className="dashboard-stat-card">
                <span>Hours studied</span>
                <strong>{studentStats.hoursStudied}</strong>
              </article>
              <article className="dashboard-stat-card">
                <span>Average grade</span>
                <strong>{studentStats.averageGrade}</strong>
              </article>
              <article className="dashboard-stat-card">
                <span>Assignments due</span>
                <strong>{studentStats.assignmentsDue}</strong>
              </article>
            </>
          )}
        </section>

        {currentUser.role === 'tutor' ? (
          <section className="dashboard-split-grid">
            <article className="dashboard-panel">
              <div className="dashboard-panel-header">
                <h2>My assigned students</h2>
                <span>Assigned by admin</span>
              </div>

              {assignedStudents.length === 0 ? <p className="dashboard-empty">No students assigned yet.</p> : null}

              {assignedStudents.map((student, index) => (
                <div className="dashboard-student-row" key={student.id}>
                  <div className="dashboard-student-avatar">{getInitials(student.name)}</div>
                  <div>
                    <h3>{student.name}</h3>
                    <p>{student.role} · {student.subject}</p>
                  </div>
                  <div className="dashboard-student-meta">
                    <strong>{formatDayLabel(student.nextSession)} {formatTime(student.nextSession)}</strong>
                    <span>{index === 0 ? 'Online now' : 'Last seen recently'}</span>
                  </div>
                </div>
              ))}
            </article>

            <article className="dashboard-panel">
              <div className="dashboard-panel-header">
                <h2>Today's schedule</h2>
              </div>

              {upcomingSessions.length === 0 ? <p className="dashboard-empty">No upcoming sessions today.</p> : null}

              {upcomingSessions.map((session, index) => (
                <div className={`dashboard-schedule-row ${index === 0 ? 'is-highlight' : ''}`} key={session.id}>
                  <span>{formatTime(session.scheduledAt)}</span>
                  <div>
                    <h3>{session.subject}</h3>
                    <p>with {session.booking?.studentName || 'Booked student'}</p>
                  </div>
                </div>
              ))}
            </article>
          </section>
        ) : (
          <>
            <section className="dashboard-split-grid">
              <article className="dashboard-panel">
                <div className="dashboard-panel-header">
                  <h2>Your tutor</h2>
                  <span className="dashboard-tag">Assigned</span>
                </div>

                {primaryTutor ? (
                  <>
                    <div className="dashboard-tutor-profile">
                      <div className="dashboard-student-avatar is-tutor">{getInitials(primaryTutor.name)}</div>
                      <div>
                        <h3>{primaryTutor.name}</h3>
                        <p>{tutorSubjects}</p>
                      </div>
                    </div>

                    <dl className="dashboard-key-values">
                      <div>
                        <dt>Subjects</dt>
                        <dd>{tutorSubjects}</dd>
                      </div>
                      <div>
                        <dt>Assigned since</dt>
                        <dd>{formatShortDate(new Date())}</dd>
                      </div>
                      <div>
                        <dt>Status</dt>
                        <dd className="is-available">Available</dd>
                      </div>
                    </dl>

                    <div className="dashboard-actions-row">
                      <Link className="dashboard-secondary-link" to={primaryTutor ? `/messages?with=${primaryTutor.id}` : '/messages'}>Message</Link>
                      <Link className="dashboard-primary-link" to={upcomingSessions[0] ? `/sessions/${upcomingSessions[0].id}/live` : '/sessions'}>Join session</Link>
                    </div>
                  </>
                ) : (
                  <p className="dashboard-empty">No tutor assigned yet.</p>
                )}
              </article>

              <article className="dashboard-panel">
                <div className="dashboard-panel-header">
                  <h2>Upcoming sessions</h2>
                  <Link className="dashboard-view-all" to="/sessions">View all</Link>
                </div>

                {upcomingSessions.length === 0 ? <p className="dashboard-empty">No upcoming sessions.</p> : null}

                {upcomingSessions.map((session, index) => (
                  <div className={`dashboard-upcoming-row ${index === 0 ? 'is-highlight' : ''}`} key={session.id}>
                    <div>
                      <h3>{session.subject}</h3>
                      <p>{formatTime(session.scheduledAt)} · {session.tutor?.name || primaryTutor?.name || 'Tutor'}</p>
                    </div>
                    <span>{formatDayLabel(session.scheduledAt)}</span>
                  </div>
                ))}
              </article>
            </section>

            <article className="dashboard-panel dashboard-panel-table">
              <div className="dashboard-panel-header">
                <h2>Recent assignments</h2>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Subject</th>
                    <th>Due</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {STUDENT_ASSIGNMENTS.map((item) => (
                    <tr key={item.task}>
                      <td>{item.task}</td>
                      <td>{item.subject}</td>
                      <td>{item.due}</td>
                      <td>
                        <span className={`dashboard-status-pill ${item.status === 'Submitted' ? 'is-submitted' : 'is-pending'}`}>
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </article>
          </>
        )}
      </div>
    </section>
  )
}

export default DashboardPage