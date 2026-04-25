import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { getBookings } from '../services/bookings.js'
import { getSessions } from '../services/sessions.js'

import './CalendarPage.css'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8) // 8am – 8pm

const STUDENT_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Sessions', to: '/sessions' },
  { label: 'Calendar', to: '/calendar' },
  { label: 'Messages', to: '/messages' },
  { label: 'Progress', to: '/dashboard' },
]

const TUTOR_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Sessions', to: '/sessions' },
  { label: 'Calendar', to: '/calendar' },
  { label: 'Messages', to: '/messages' },
  { label: 'Reports', to: '/dashboard' },
]

function getInitials(name) {
  return (name || '').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()
}

function getMondayOfWeek(date) {
  const d = new Date(date)
  const day = d.getDay() // 0=Sun, 1=Mon...
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function addDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

function formatHeaderDate(date) {
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function formatHour(h) {
  if (h === 0) return '12 AM'
  if (h < 12) return `${h} AM`
  if (h === 12) return '12 PM'
  return `${h - 12} PM`
}

function formatWeekRange(monday) {
  const sunday = addDays(monday, 6)
  const opts = { month: 'short', day: 'numeric' }
  return `${monday.toLocaleDateString([], opts)} – ${sunday.toLocaleDateString([], { ...opts, year: 'numeric' })}`
}

function sessionColor(session, currentUser) {
  if (currentUser.role === 'tutor') return 'cal-block--blue'
  if (session.booking?.paymentStatus === 'paid' || session.booking) return 'cal-block--green'
  return 'cal-block--yellow'
}

function CalendarPage({ currentUser }) {
  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek(new Date()))
  const [sessions, setSessions] = useState([])
  const [bookings, setBookings] = useState([])
  const [view, setView] = useState('week')
  const [error, setError] = useState('')

  const navItems = currentUser.role === 'tutor' ? TUTOR_NAV_ITEMS : STUDENT_NAV_ITEMS
  const avatarInitials = getInitials(currentUser.name)

  useEffect(() => {
    const load = async () => {
      try {
        const [sessionResults, bookingResults] = await Promise.all([
          getSessions(currentUser.role === 'tutor' ? { tutorId: currentUser.id } : {}),
          currentUser.role === 'student' ? getBookings(currentUser.id, 'student') : Promise.resolve([]),
        ])
        setSessions(sessionResults)
        setBookings(bookingResults)
      } catch (e) {
        setError(e.message)
      }
    }
    load()
  }, [currentUser.id, currentUser.role])

  const weekDays = useMemo(() => (
    Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  ), [weekStart])

  // Map sessions to the current week
  const bookedSessionIds = useMemo(() => new Set(bookings.map((b) => b.sessionId)), [bookings])
  const bookingBySessionId = useMemo(() => {
    const m = {}
    for (const b of bookings) m[b.sessionId] = b
    return m
  }, [bookings])

  const calSessions = useMemo(() => {
    const weekEnd = addDays(weekStart, 7)
    return sessions
      .filter((s) => {
        const d = new Date(s.scheduledAt)
        return d >= weekStart && d < weekEnd && (
          currentUser.role === 'tutor' || bookedSessionIds.has(s.id)
        )
      })
      .map((s) => ({
        ...s,
        booking: bookingBySessionId[s.id] || null,
      }))
  }, [sessions, weekStart, currentUser.role, bookedSessionIds, bookingBySessionId])

  // For each session compute grid position
  function getGridStyle(session) {
    const d = new Date(session.scheduledAt)
    const startHour = d.getHours() + d.getMinutes() / 60
    const startRow = startHour - HOURS[0]
    const durationH = (session.durationMinutes || 60) / 60
    return {
      top: `${startRow * 64}px`,
      height: `${Math.max(durationH * 64 - 4, 28)}px`,
    }
  }

  const prevWeek = () => setWeekStart((w) => addDays(w, -7))
  const nextWeek = () => setWeekStart((w) => addDays(w, 7))
  const goToday = () => setWeekStart(getMondayOfWeek(new Date()))

  const today = new Date()

  return (
    <section className="cal-page">
      <header className="cal-topbar">
        <div className="cal-brand">
          <div className="cal-brand-mark">T</div>
          <strong>TutorHub</strong>
          {currentUser.role === 'tutor' ? <span className="cal-role-pill">Tutor</span> : null}
        </div>
        <nav className="cal-nav" aria-label="Navigation">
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
        <div className="cal-avatar">{avatarInitials}</div>
      </header>

      <div className="cal-body">
        <div className="cal-toolbar">
          <div className="cal-toolbar-left">
            <h1>Calendar</h1>
            <span className="cal-week-range">{formatWeekRange(weekStart)}</span>
          </div>
          <div className="cal-toolbar-right">
            {currentUser.role === 'tutor' && (
              <button className="cal-btn-secondary" type="button">Set availability</button>
            )}
            {currentUser.role === 'tutor' && (
              <Link className="cal-btn-primary" to="/sessions/new">+ Add slot</Link>
            )}
            <div className="cal-view-tabs" role="tablist">
              {['day', 'week', 'month'].map((v) => (
                <button
                  key={v}
                  role="tab"
                  type="button"
                  className={`cal-view-tab${view === v ? ' cal-view-tab--active' : ''}`}
                  onClick={() => setView(v)}
                >
                  {v.charAt(0).toUpperCase() + v.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="cal-nav-row">
          <button className="cal-nav-btn" type="button" onClick={prevWeek} aria-label="Previous week">‹</button>
          <button className="cal-nav-btn cal-today-btn" type="button" onClick={goToday}>Today</button>
          <button className="cal-nav-btn" type="button" onClick={nextWeek} aria-label="Next week">›</button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className="cal-grid-wrap">
          {/* Day headers */}
          <div className="cal-day-headers">
            <div className="cal-time-gutter" />
            {weekDays.map((day, i) => {
              const isToday = day.toDateString() === today.toDateString()
              return (
                <div key={i} className={`cal-day-header${isToday ? ' cal-day-header--today' : ''}`}>
                  <span className="cal-day-name">{DAYS[i]}</span>
                  <span className={`cal-day-num${isToday ? ' cal-day-num--today' : ''}`}>{day.getDate()}</span>
                </div>
              )
            })}
          </div>

          {/* Grid */}
          <div className="cal-grid-scroll">
            <div className="cal-grid">
              {/* Time gutters */}
              <div className="cal-time-col">
                {HOURS.map((h) => (
                  <div key={h} className="cal-time-cell">{formatHour(h)}</div>
                ))}
              </div>

              {/* Day columns */}
              {weekDays.map((day, di) => {
                const daySessions = calSessions.filter((s) => {
                  const d = new Date(s.scheduledAt)
                  return d.toDateString() === day.toDateString()
                })
                const isToday = day.toDateString() === today.toDateString()
                return (
                  <div key={di} className={`cal-day-col${isToday ? ' cal-day-col--today' : ''}`}>
                    {HOURS.map((h) => (
                      <div key={h} className="cal-hour-row" />
                    ))}
                    {daySessions.map((session) => {
                      const style = getGridStyle(session)
                      const colorClass = sessionColor(session, currentUser)
                      return (
                        <Link
                          key={session.id}
                          to={`/sessions/${session.id}`}
                          className={`cal-block ${colorClass}`}
                          style={style}
                          title={`${session.subject} — ${new Date(session.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                        >
                          <span className="cal-block-subject">{session.subject}</span>
                          <span className="cal-block-time">
                            {new Date(session.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {currentUser.role === 'tutor' && session.booking?.studentName && (
                            <span className="cal-block-student">{session.booking.studentName}</span>
                          )}
                          {currentUser.role === 'student' && session.tutor?.name && (
                            <span className="cal-block-student">{session.tutor.name}</span>
                          )}
                        </Link>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="cal-legend">
          {currentUser.role === 'tutor' ? (
            <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot--blue" /> Your sessions</span>
          ) : (
            <>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot--green" /> Confirmed</span>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot--yellow" /> Pending</span>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export default CalendarPage
