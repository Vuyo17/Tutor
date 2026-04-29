import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { useToast } from '../components/ToastCenter.jsx'
import useLocalStorage from '../hooks/useLocalStorage.js'
import { bookSession, getBookings } from '../services/bookings.js'
import { createSession, getSessions, updateSession } from '../services/sessions.js'

import './CalendarPage.css'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8)
const TIMEZONE_OPTIONS = [
  'UTC',
  'Africa/Johannesburg',
  'Africa/Nairobi',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
]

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

function getInitials(name) {
  return (name || '').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()
}

function getMondayOfWeek(date) {
  const d = new Date(date)
  const day = d.getDay()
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

function addMonths(date, n) {
  const d = new Date(date)
  d.setMonth(d.getMonth() + n)
  return d
}

function formatHour(hour) {
  if (hour === 0) return '12 AM'
  if (hour < 12) return `${hour} AM`
  if (hour === 12) return '12 PM'
  return `${hour - 12} PM`
}

function getDateKeyInZone(value, timeZone) {
  return new Date(value).toLocaleDateString('en-CA', { timeZone })
}

function getHourInZone(value, timeZone) {
  return Number(new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(value)))
}

function getMinuteInZone(value, timeZone) {
  return Number(new Intl.DateTimeFormat('en-US', {
    minute: '2-digit',
    timeZone,
  }).format(new Date(value)))
}

function getMonthGrid(anchorDate) {
  const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1)
  const gridStart = getMondayOfWeek(firstOfMonth)
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
}

function zonedLocalToIso(dateKey, hour, minute, timeZone) {
  const localGuess = new Date(`${dateKey}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`)
  const sameMomentInZone = new Date(localGuess.toLocaleString('en-US', { timeZone }))
  const offset = localGuess.getTime() - sameMomentInZone.getTime()
  return new Date(localGuess.getTime() + offset).toISOString()
}

function formatInZone(value, timeZone, options) {
  return new Date(value).toLocaleString([], {
    ...options,
    timeZone,
  })
}

function sessionColor(session, currentUser, myBookedSessionIds) {
  if (currentUser.role === 'tutor') return 'cal-block--blue'
  if (myBookedSessionIds.has(session.id)) return 'cal-block--green'
  if (session.booking && session.booking.studentId !== currentUser.id) return 'cal-block--gray'
  return 'cal-block--yellow'
}

function CalendarPage({ currentUser }) {
  const { pushToast } = useToast()
  const [anchorDate, setAnchorDate] = useState(() => new Date())
  const [sessions, setSessions] = useState([])
  const [bookings, setBookings] = useState([])
  const [view, setView] = useState('week')
  const [timezone, setTimezone] = useLocalStorage('tutorflow-calendar-timezone', Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
  const [availabilityBlocks, setAvailabilityBlocks] = useLocalStorage(`tutorflow-availability-${currentUser.id}`, [])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [draggingSessionId, setDraggingSessionId] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [showAvailabilityEditor, setShowAvailabilityEditor] = useState(false)
  const [showRecurringEditor, setShowRecurringEditor] = useState(false)
  const [availabilityForm, setAvailabilityForm] = useState({ dayIndex: '0', startHour: '9', endHour: '12', label: 'Office hours' })
  const [recurringForm, setRecurringForm] = useState({
    subject: '',
    description: '',
    startDate: '',
    startHour: '16',
    durationMinutes: '60',
    price: '0',
    weeks: '4',
  })
  const [error, setError] = useState('')

  const navItems = currentUser.role === 'tutor' ? TUTOR_NAV_ITEMS : STUDENT_NAV_ITEMS
  const avatarInitials = getInitials(currentUser.name)

  useEffect(() => {
    const load = async () => {
      try {
        const [sessionResults, bookingResults] = await Promise.all([
          getSessions(currentUser.role === 'tutor' ? { tutorId: currentUser.id } : {}),
          getBookings(currentUser.id, currentUser.role),
        ])
        setSessions(sessionResults)
        setBookings(bookingResults)
      } catch (e) {
        setError(e.message)
      }
    }
    load()
  }, [currentUser.id, currentUser.role])

  const myBookedSessionIds = useMemo(() => new Set(bookings.map((booking) => booking.session.id)), [bookings])
  const selectedSession = useMemo(() => sessions.find((session) => session.id === selectedSessionId) || null, [selectedSessionId, sessions])

  const roleScopedSessions = useMemo(() => {
    if (currentUser.role === 'tutor') {
      return sessions.filter((session) => session.tutorId === currentUser.id)
    }

    return sessions
  }, [currentUser.id, currentUser.role, sessions])

  const weekDays = useMemo(() => {
    const start = getMondayOfWeek(anchorDate)
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [anchorDate])

  const dayDate = useMemo(() => {
    const d = new Date(anchorDate)
    d.setHours(0, 0, 0, 0)
    return d
  }, [anchorDate])

  const monthDays = useMemo(() => getMonthGrid(anchorDate), [anchorDate])

  const visibleSessions = useMemo(() => {
    const sorted = [...roleScopedSessions].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))

    if (view === 'day') {
      const dayKey = getDateKeyInZone(dayDate, timezone)
      return sorted.filter((session) => getDateKeyInZone(session.scheduledAt, timezone) === dayKey)
    }

    if (view === 'week') {
      const dayKeys = new Set(weekDays.map((day) => getDateKeyInZone(day, timezone)))
      return sorted.filter((session) => dayKeys.has(getDateKeyInZone(session.scheduledAt, timezone)))
    }

    const month = anchorDate.getMonth()
    const year = anchorDate.getFullYear()
    return sorted.filter((session) => {
      const inZone = new Date(new Date(session.scheduledAt).toLocaleString('en-US', { timeZone: timezone }))
      return inZone.getMonth() === month && inZone.getFullYear() === year
    })
  }, [anchorDate, dayDate, roleScopedSessions, timezone, view, weekDays])

  const onNavigate = (direction) => {
    if (view === 'day') {
      setAnchorDate((current) => addDays(current, direction))
      return
    }
    if (view === 'week') {
      setAnchorDate((current) => addDays(current, direction * 7))
      return
    }
    setAnchorDate((current) => addMonths(current, direction))
  }

  const goToday = () => setAnchorDate(new Date())

  const toolbarLabel = useMemo(() => {
    if (view === 'day') {
      return anchorDate.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })
    }
    if (view === 'week') {
      const monday = getMondayOfWeek(anchorDate)
      const sunday = addDays(monday, 6)
      return `${monday.toLocaleDateString([], { month: 'short', day: 'numeric' })} - ${sunday.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`
    }
    return anchorDate.toLocaleDateString([], { month: 'long', year: 'numeric' })
  }, [anchorDate, view])

  const getGridStyle = (session) => {
    const hour = getHourInZone(session.scheduledAt, timezone)
    const minute = getMinuteInZone(session.scheduledAt, timezone)
    const start = hour + (minute / 60)
    const startRow = start - HOURS[0]
    const durationHours = (session.durationMinutes || 60) / 60

    return {
      top: `${startRow * 64}px`,
      height: `${Math.max(durationHours * 64 - 4, 28)}px`,
    }
  }

  const onDragStart = (sessionId) => {
    setDraggingSessionId(sessionId)
  }

  const onDropAtHour = async (dayDateValue, hour) => {
    if (!draggingSessionId || currentUser.role !== 'tutor') {
      return
    }

    const session = sessions.find((item) => item.id === draggingSessionId)
    if (!session) {
      setDraggingSessionId('')
      return
    }

    const dayKey = getDateKeyInZone(dayDateValue, timezone)
    const minute = getMinuteInZone(session.scheduledAt, timezone)
    const scheduledAt = zonedLocalToIso(dayKey, hour, minute, timezone)

    setIsSaving(true)
    try {
      const updated = await updateSession(session.id, {
        actorId: currentUser.id,
        tutorId: session.tutorId,
        subject: session.subject,
        description: session.description,
        scheduledAt,
        durationMinutes: session.durationMinutes,
        price: session.price,
      })
      setSessions((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      pushToast({
        kind: 'success',
        title: 'Session moved',
        message: `${session.subject} was rescheduled on the calendar.`,
      })
    } catch (e) {
      pushToast({
        kind: 'error',
        title: 'Reschedule failed',
        message: e.message,
      })
    } finally {
      setDraggingSessionId('')
      setIsSaving(false)
    }
  }

  const addAvailability = () => {
    const block = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      dayIndex: Number(availabilityForm.dayIndex),
      startHour: Number(availabilityForm.startHour),
      endHour: Number(availabilityForm.endHour),
      label: availabilityForm.label.trim() || 'Available',
    }

    if (block.endHour <= block.startHour) {
      pushToast({
        kind: 'warning',
        title: 'Invalid availability',
        message: 'End hour must be later than start hour.',
      })
      return
    }

    setAvailabilityBlocks((prev) => [...prev, block])
    pushToast({ kind: 'success', title: 'Availability saved', message: `${DAYS[block.dayIndex]} block added.` })
  }

  const removeAvailability = (id) => {
    setAvailabilityBlocks((prev) => prev.filter((item) => item.id !== id))
  }

  const createRecurringSlots = async () => {
    const totalWeeks = Number(recurringForm.weeks)
    if (!recurringForm.subject.trim() || recurringForm.description.trim().length < 10 || !recurringForm.startDate || totalWeeks < 1) {
      pushToast({
        kind: 'warning',
        title: 'Missing recurring details',
        message: 'Add subject, valid description, start date, and number of weeks.',
      })
      return
    }

    setIsSaving(true)
    let createdCount = 0

    try {
      for (let i = 0; i < totalWeeks; i += 1) {
        const d = new Date(recurringForm.startDate)
        d.setDate(d.getDate() + (i * 7))
        const dateKey = d.toISOString().slice(0, 10)
        const scheduledAt = zonedLocalToIso(dateKey, Number(recurringForm.startHour), 0, timezone)

        const created = await createSession({
          tutorId: currentUser.id,
          subject: recurringForm.subject.trim(),
          description: recurringForm.description.trim(),
          scheduledAt,
          durationMinutes: Number(recurringForm.durationMinutes),
          price: Number(recurringForm.price),
        })

        createdCount += 1
        setSessions((prev) => [...prev, created])
      }

      pushToast({
        kind: 'success',
        title: 'Recurring slots created',
        message: `${createdCount} weekly slot(s) were added.`,
      })
    } catch (e) {
      pushToast({ kind: 'error', title: 'Recurring creation failed', message: e.message })
    } finally {
      setIsSaving(false)
    }
  }

  const handleQuickBook = async () => {
    if (!selectedSession) {
      return
    }

    setIsSaving(true)
    try {
      await bookSession({
        sessionId: selectedSession.id,
        studentId: currentUser.id,
      })

      const [sessionResults, bookingResults] = await Promise.all([
        getSessions(),
        getBookings(currentUser.id, currentUser.role),
      ])

      setSessions(sessionResults)
      setBookings(bookingResults)

      pushToast({
        kind: 'success',
        title: 'Booking confirmed',
        message: `${selectedSession.subject} is now booked.`,
      })
    } catch (e) {
      pushToast({
        kind: 'error',
        title: 'Booking failed',
        message: e.message,
      })
    } finally {
      setIsSaving(false)
    }
  }

  const renderAvailabilityOverlay = (dayIndex) => {
    if (currentUser.role !== 'tutor') return null

    return availabilityBlocks
      .filter((block) => block.dayIndex === dayIndex)
      .map((block) => {
        const top = (block.startHour - HOURS[0]) * 64
        const height = Math.max((block.endHour - block.startHour) * 64 - 4, 20)
        return (
          <div
            key={block.id}
            className="cal-availability"
            style={{ top: `${top}px`, height: `${height}px` }}
            title={`${block.label}: ${formatHour(block.startHour)} - ${formatHour(block.endHour)}`}
          >
            <span>{block.label}</span>
          </div>
        )
      })
  }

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
            <span className="cal-week-range">{toolbarLabel}</span>
          </div>
          <div className="cal-toolbar-right">
            <label className="cal-tz-select-wrap" htmlFor="timezone-select">
              Time zone
              <select
                id="timezone-select"
                className="cal-tz-select"
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </label>
            {currentUser.role === 'tutor' && (
              <button className="cal-btn-secondary" type="button" onClick={() => setShowAvailabilityEditor((v) => !v)}>
                {showAvailabilityEditor ? 'Hide availability' : 'Set availability'}
              </button>
            )}
            {currentUser.role === 'tutor' && (
              <button className="cal-btn-secondary" type="button" onClick={() => setShowRecurringEditor((v) => !v)}>
                {showRecurringEditor ? 'Hide recurring' : 'Recurring slots'}
              </button>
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
          <button className="cal-nav-btn" type="button" onClick={() => onNavigate(-1)} aria-label="Previous">‹</button>
          <button className="cal-nav-btn cal-today-btn" type="button" onClick={goToday}>Today</button>
          <button className="cal-nav-btn" type="button" onClick={() => onNavigate(1)} aria-label="Next">›</button>
          {isSaving ? <span className="cal-saving">Saving changes...</span> : null}
        </div>

        {error && <div className="error-banner">{error}</div>}

        {showAvailabilityEditor && currentUser.role === 'tutor' && (
          <div className="cal-editor-row">
            <div className="cal-editor-card">
              <h3>Availability blocks</h3>
              <div className="cal-editor-grid">
                <label>
                  Day
                  <select value={availabilityForm.dayIndex} onChange={(event) => setAvailabilityForm((prev) => ({ ...prev, dayIndex: event.target.value }))}>
                    {DAYS.map((day, idx) => <option key={day} value={idx}>{day}</option>)}
                  </select>
                </label>
                <label>
                  Start
                  <select value={availabilityForm.startHour} onChange={(event) => setAvailabilityForm((prev) => ({ ...prev, startHour: event.target.value }))}>
                    {HOURS.map((h) => <option key={h} value={h}>{formatHour(h)}</option>)}
                  </select>
                </label>
                <label>
                  End
                  <select value={availabilityForm.endHour} onChange={(event) => setAvailabilityForm((prev) => ({ ...prev, endHour: event.target.value }))}>
                    {HOURS.map((h) => <option key={h} value={h}>{formatHour(h)}</option>)}
                  </select>
                </label>
                <label>
                  Label
                  <input value={availabilityForm.label} onChange={(event) => setAvailabilityForm((prev) => ({ ...prev, label: event.target.value }))} />
                </label>
              </div>
              <button className="cal-btn-primary" type="button" onClick={addAvailability}>Add availability</button>
              {availabilityBlocks.length > 0 && (
                <ul className="cal-chip-list">
                  {availabilityBlocks.map((block) => (
                    <li key={block.id}>
                      <span>{DAYS[block.dayIndex]} {formatHour(block.startHour)}-{formatHour(block.endHour)} ({block.label})</span>
                      <button type="button" onClick={() => removeAvailability(block.id)}>Remove</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {showRecurringEditor && currentUser.role === 'tutor' && (
          <div className="cal-editor-row">
            <div className="cal-editor-card">
              <h3>Create recurring sessions</h3>
              <div className="cal-editor-grid cal-editor-grid--recurring">
                <label>
                  Subject
                  <input value={recurringForm.subject} onChange={(event) => setRecurringForm((prev) => ({ ...prev, subject: event.target.value }))} />
                </label>
                <label>
                  Start date
                  <input type="date" value={recurringForm.startDate} onChange={(event) => setRecurringForm((prev) => ({ ...prev, startDate: event.target.value }))} />
                </label>
                <label>
                  Hour
                  <select value={recurringForm.startHour} onChange={(event) => setRecurringForm((prev) => ({ ...prev, startHour: event.target.value }))}>
                    {HOURS.map((h) => <option key={h} value={h}>{formatHour(h)}</option>)}
                  </select>
                </label>
                <label>
                  Weeks
                  <input type="number" min="1" max="12" value={recurringForm.weeks} onChange={(event) => setRecurringForm((prev) => ({ ...prev, weeks: event.target.value }))} />
                </label>
                <label>
                  Duration (min)
                  <input type="number" min="30" step="15" value={recurringForm.durationMinutes} onChange={(event) => setRecurringForm((prev) => ({ ...prev, durationMinutes: event.target.value }))} />
                </label>
                <label>
                  Price
                  <input type="number" min="0" step="1" value={recurringForm.price} onChange={(event) => setRecurringForm((prev) => ({ ...prev, price: event.target.value }))} />
                </label>
              </div>
              <label className="cal-editor-description">
                Description
                <textarea value={recurringForm.description} onChange={(event) => setRecurringForm((prev) => ({ ...prev, description: event.target.value }))} />
              </label>
              <button className="cal-btn-primary" type="button" onClick={createRecurringSlots}>Create recurring slots</button>
            </div>
          </div>
        )}

        {view !== 'month' ? (
          <div className="cal-grid-wrap">
            <div className="cal-day-headers" style={{ gridTemplateColumns: view === 'day' ? '56px 1fr' : '56px repeat(7, 1fr)' }}>
              <div className="cal-time-gutter" />
              {(view === 'day' ? [dayDate] : weekDays).map((day, i) => {
                const isToday = day.toDateString() === new Date().toDateString()
                return (
                  <div key={String(day)} className={`cal-day-header${isToday ? ' cal-day-header--today' : ''}`}>
                    <span className="cal-day-name">{view === 'day' ? day.toLocaleDateString([], { weekday: 'short' }) : DAYS[i]}</span>
                    <span className={`cal-day-num${isToday ? ' cal-day-num--today' : ''}`}>{day.getDate()}</span>
                  </div>
                )
              })}
            </div>

            <div className="cal-grid-scroll">
              <div className="cal-grid" style={{ gridTemplateColumns: view === 'day' ? '56px 1fr' : '56px repeat(7, 1fr)' }}>
                <div className="cal-time-col">
                  {HOURS.map((h) => (
                    <div key={h} className="cal-time-cell">{formatHour(h)}</div>
                  ))}
                </div>

                {(view === 'day' ? [dayDate] : weekDays).map((day, dayIndex) => {
                  const dayKey = getDateKeyInZone(day, timezone)
                  const daySessions = visibleSessions.filter((session) => getDateKeyInZone(session.scheduledAt, timezone) === dayKey)
                  return (
                    <div key={dayKey} className="cal-day-col">
                      {HOURS.map((h) => (
                        <div
                          key={h}
                          className="cal-hour-row cal-drop-target"
                          onDragOver={(event) => {
                            if (currentUser.role === 'tutor') event.preventDefault()
                          }}
                          onDrop={(event) => {
                            event.preventDefault()
                            onDropAtHour(day, h)
                          }}
                        />
                      ))}

                      {renderAvailabilityOverlay(view === 'day' ? (day.getDay() + 6) % 7 : dayIndex)}

                      {daySessions.map((session) => {
                        const style = getGridStyle(session)
                        const colorClass = sessionColor(session, currentUser, myBookedSessionIds)
                        const isBookedByOther = currentUser.role === 'student' && session.booking && session.booking.studentId !== currentUser.id

                        return (
                          <button
                            key={session.id}
                            type="button"
                            draggable={currentUser.role === 'tutor'}
                            onDragStart={() => onDragStart(session.id)}
                            onClick={() => setSelectedSessionId(session.id)}
                            className={`cal-block ${colorClass}${selectedSessionId === session.id ? ' cal-block--selected' : ''}`}
                            style={style}
                            title={`${session.subject} - ${formatInZone(session.scheduledAt, timezone, { hour: '2-digit', minute: '2-digit' })}`}
                            disabled={isBookedByOther}
                          >
                            <span className="cal-block-subject">{session.subject}</span>
                            <span className="cal-block-time">
                              {formatInZone(session.scheduledAt, timezone, { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {session.tutor?.name && currentUser.role === 'student' ? <span className="cal-block-student">{session.tutor.name}</span> : null}
                            {session.booking?.studentName && currentUser.role === 'tutor' ? <span className="cal-block-student">{session.booking.studentName}</span> : null}
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="cal-month-wrap">
            <div className="cal-month-grid">
              {DAYS.map((day) => (
                <div key={day} className="cal-month-head">{day}</div>
              ))}

              {monthDays.map((day) => {
                const dayKey = getDateKeyInZone(day, timezone)
                const inCurrentMonth = day.getMonth() === anchorDate.getMonth()
                const sessionsInDay = visibleSessions.filter((session) => getDateKeyInZone(session.scheduledAt, timezone) === dayKey)
                return (
                  <article key={dayKey} className={`cal-month-cell${inCurrentMonth ? '' : ' is-muted'}`}>
                    <header>
                      <span>{day.getDate()}</span>
                    </header>
                    <div className="cal-month-items">
                      {sessionsInDay.slice(0, 2).map((session) => (
                        <button
                          key={session.id}
                          type="button"
                          className={`cal-month-pill ${sessionColor(session, currentUser, myBookedSessionIds)}`}
                          onClick={() => setSelectedSessionId(session.id)}
                        >
                          {formatInZone(session.scheduledAt, timezone, { hour: '2-digit', minute: '2-digit' })} {session.subject}
                        </button>
                      ))}
                      {sessionsInDay.length > 2 ? <span className="cal-month-more">+{sessionsInDay.length - 2} more</span> : null}
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        )}

        <div className="cal-legend">
          {currentUser.role === 'tutor' ? (
            <>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot--blue" /> Your sessions</span>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot--availability" /> Availability</span>
            </>
          ) : (
            <>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot--green" /> Booked by you</span>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot--yellow" /> Available to book</span>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot--gray" /> Taken</span>
            </>
          )}
        </div>

        {selectedSession && (
          <aside className="cal-session-drawer">
            <div>
              <h3>{selectedSession.subject}</h3>
              <p>{selectedSession.description}</p>
            </div>
            <div className="cal-session-meta">
              <span>{formatInZone(selectedSession.scheduledAt, timezone, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
              <span>{formatInZone(selectedSession.scheduledAt, timezone, { hour: '2-digit', minute: '2-digit' })}</span>
              <span>{selectedSession.durationMinutes || 60} min</span>
              <span>${Number(selectedSession.price || 0).toFixed(0)}</span>
              {selectedSession.tutor?.name ? <span>Tutor: {selectedSession.tutor.name}</span> : null}
            </div>

            <div className="cal-session-actions">
              <Link to={`/sessions/${selectedSession.id}`} className="cal-btn-secondary">Open details</Link>
              {currentUser.role === 'student' && !selectedSession.booking && (
                <button type="button" className="cal-btn-primary" onClick={handleQuickBook} disabled={isSaving}>
                  {isSaving ? 'Booking...' : 'Book from calendar'}
                </button>
              )}
              {currentUser.role === 'student' && selectedSession.booking?.studentId === currentUser.id && (
                <span className="cal-booked-pill">Already booked</span>
              )}
              {currentUser.role === 'student' && selectedSession.booking?.studentId && selectedSession.booking.studentId !== currentUser.id && (
                <span className="cal-booked-pill cal-booked-pill--full">This slot is taken</span>
              )}
            </div>
          </aside>
        )}
      </div>
    </section>
  )
}

export default CalendarPage
