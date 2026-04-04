import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { bookSession } from '../services/bookings.js'
import { getSessionById } from '../services/sessions.js'

function formatSessionTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'full',
    timeStyle: 'short',
  })
}

function SessionDetailsPage({ currentUser }) {
  const { sessionId } = useParams()
  const [session, setSession] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isBooking, setIsBooking] = useState(false)

  useEffect(() => {
    const loadSession = async () => {
      try {
        const sessionResult = await getSessionById(sessionId)
        setSession(sessionResult)
      } catch (error) {
        setErrorMessage(error.message)
      }
    }

    loadSession()
  }, [sessionId])

  const handleBooking = async () => {
    setIsBooking(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const updatedSession = await bookSession({
        sessionId,
        studentId: currentUser.id,
      })
      setSession(updatedSession)
      setSuccessMessage('Session booked successfully. You can now access the session chat.')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsBooking(false)
    }
  }

  const isBookedByCurrentStudent = session?.booking?.studentId === currentUser.id
  const isBookedByAnotherStudent = Boolean(session?.booking) && !isBookedByCurrentStudent

  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Details</span>
        <h1>Session details</h1>
        <p>{currentUser.role === 'tutor' ? 'Tutor controls and attendee info will appear here.' : 'Booking details and tutor information will appear here.'}</p>
      </header>

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}
      {successMessage ? <div className="success-banner">{successMessage}</div> : null}
      {!session && !errorMessage ? <div className="card"><p>Loading session...</p></div> : null}

      {session ? (
        <div className="card stack">
          <span className="badge">{session.subject}</span>
          <h2>{session.tutor?.name || 'Tutor unavailable'}</h2>
          <p>{session.description}</p>
          <p className="meta">{formatSessionTime(session.scheduledAt)} · {session.durationMinutes} mins · ${Number(session.price || 0).toFixed(0)}</p>
          <div className="badge-row">
            {(session.tutor?.subjects || []).map((subject) => (
              <span className="badge" key={subject}>{subject}</span>
            ))}
          </div>
          {session.booking ? (
            <p className="meta">
              {currentUser.role === 'tutor'
                ? `Booked by ${session.booking.studentName}`
                : isBookedByCurrentStudent
                  ? 'You have booked this session.'
                  : 'This session is no longer available.'}
            </p>
          ) : null}
          {currentUser.role === 'student' && !session.booking ? (
            <button className="button" type="button" disabled={isBooking} onClick={handleBooking}>
              {isBooking ? 'Booking...' : 'Book session'}
            </button>
          ) : null}
          {currentUser.role === 'student' && isBookedByAnotherStudent ? (
            <button className="button-secondary" type="button" disabled>
              Session unavailable
            </button>
          ) : null}
          <Link className="link-button" to={`/sessions/${session.id}/chat`}>Open session chat</Link>
        </div>
      ) : null}
    </section>
  )
}

export default SessionDetailsPage