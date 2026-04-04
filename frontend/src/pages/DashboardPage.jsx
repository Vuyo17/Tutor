import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { getBookings } from '../services/bookings.js'
import { getNotifications } from '../services/notifications.js'
import { getSessions } from '../services/sessions.js'
import { getTutors } from '../services/users.js'

function DashboardPage({ currentUser, onLogout }) {
  const [bookings, setBookings] = useState([])
  const [notifications, setNotifications] = useState([])
  const [sessions, setSessions] = useState([])
  const [tutors, setTutors] = useState([])
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [bookingResults, notificationResults, sessionResults, tutorResults] = await Promise.all([
          getBookings(currentUser.id, currentUser.role),
          getNotifications(currentUser.id, currentUser.role),
          getSessions(currentUser.role === 'tutor' ? { tutorId: currentUser.id } : {}),
          getTutors(),
        ])
        setBookings(bookingResults)
        setNotifications(notificationResults)
        setSessions(sessionResults)
        setTutors(tutorResults)
      } catch (error) {
        setErrorMessage(error.message)
      }
    }

    loadDashboard()
  }, [currentUser.id, currentUser.role])

  const bookedStudentsCount = bookings.length
  const availableTutorCount = tutors.length

  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Dashboard</span>
        <h1>Your tutoring hub</h1>
        <p>Signed in as {currentUser.name}. Your role determines the tools and data shown here.</p>
      </header>

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}

      <section className="stats-grid">
        <article className="stat-tile">
          <strong>{currentUser.role === 'tutor' ? sessions.length : bookings.length}</strong>
          <span className="meta">{currentUser.role === 'tutor' ? 'Sessions created' : 'Booked sessions'}</span>
        </article>
        <article className="stat-tile">
          <strong>{currentUser.role === 'tutor' ? bookedStudentsCount : sessions.length}</strong>
          <span className="meta">{currentUser.role === 'tutor' ? 'Students enrolled' : 'Available sessions'}</span>
        </article>
        <article className="stat-tile">
          <strong>{notifications.length || availableTutorCount}</strong>
          <span className="meta">{currentUser.role === 'tutor' ? 'Recent alerts' : 'Available tutors'}</span>
        </article>
      </section>

      <div className="card-grid">
        <article className="card stack">
          <div className="row-start">
            <div className="stack">
              <span className="role-pill">{currentUser.role}</span>
              <h2>{currentUser.name}</h2>
              <p>{currentUser.email}</p>
            </div>
            <button className="button-secondary" type="button" onClick={onLogout}>Log out</button>
          </div>
          <div className="badge-row">
            {(currentUser.subjects || []).map((subject) => (
              <span className="badge" key={subject}>{subject}</span>
            ))}
          </div>
          <p>{currentUser.bio || 'Add a short bio during registration to describe your learning goals or tutoring style.'}</p>
        </article>

        <article className="card stack">
          <h2>{currentUser.role === 'tutor' ? 'Tutor tools' : 'Student tools'}</h2>
          <p>
            {currentUser.role === 'tutor'
              ? 'Create sessions, manage enrolled students, and respond to messages.'
              : 'Browse tutors, book upcoming sessions, and join session chats.'}
          </p>
          <p className="meta">Next milestones attach live session, booking, and review data to this dashboard.</p>
        </article>

        <article className="card stack">
          <h2>Notifications</h2>
          {notifications.length === 0 ? <p>No new alerts yet.</p> : null}
          {notifications.map((notification) => (
            <div className="row-start" key={notification.id}>
              <div className="stack">
                <p>{notification.message}</p>
                <p className="meta">{new Date(notification.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
              </div>
              <Link className="link-button" to={`/sessions/${notification.sessionId}`}>Open</Link>
            </div>
          ))}
        </article>

        {currentUser.role === 'tutor' ? (
          <article className="card stack">
            <h2>Your sessions</h2>
            {sessions.length === 0 ? <p>No sessions created yet.</p> : null}
            {sessions.map((session) => (
              <div className="row-start" key={session.id}>
                <div className="stack">
                  <p>{session.subject}</p>
                  <p className="meta">
                    {new Date(session.scheduledAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    {session.booking ? ` · ${session.booking.studentName}` : ' · Waiting for bookings'}
                  </p>
                </div>
                <Link className="link-button" to={`/sessions/${session.id}`}>View</Link>
              </div>
            ))}
          </article>
        ) : (
          <article className="card stack">
            <h2>Booked sessions</h2>
            {bookings.length === 0 ? <p>You have not booked any sessions yet.</p> : null}
            {bookings.map((booking) => (
              <div className="row-start" key={booking.id}>
                <div className="stack">
                  <p>{booking.session.subject}</p>
                  <p className="meta">{booking.session.tutor?.name} · {new Date(booking.session.scheduledAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </div>
                <Link className="link-button" to={`/sessions/${booking.session.id}`}>View</Link>
              </div>
            ))}
          </article>
        )}

        {currentUser.role === 'student' ? (
          <article className="card stack">
            <h2>Available tutors</h2>
            {tutors.map((tutor) => (
              <div className="row-start" key={tutor.id}>
                <div className="stack">
                  <p>{tutor.name}</p>
                  <p className="meta">{(tutor.subjects || []).join(', ') || 'General support'}</p>
                </div>
                <Link className="link-button" to="/sessions">Browse</Link>
              </div>
            ))}
          </article>
        ) : null}
      </div>
    </section>
  )
}

export default DashboardPage