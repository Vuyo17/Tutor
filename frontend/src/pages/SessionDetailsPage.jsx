import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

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

  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Details</span>
        <h1>Session details</h1>
        <p>{currentUser.role === 'tutor' ? 'Tutor controls and attendee info will appear here.' : 'Booking details and tutor information will appear here.'}</p>
      </header>

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}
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
          <Link className="link-button" to={`/sessions/${session.id}/chat`}>Open session chat</Link>
        </div>
      ) : null}
    </section>
  )
}

export default SessionDetailsPage