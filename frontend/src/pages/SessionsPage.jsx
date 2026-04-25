import { useCallback, useEffect, useState } from 'react'

import SessionCard from '../components/SessionCard.jsx'
import {
  createSession,
  deleteSession,
  getSessions,
  updateSession,
} from '../services/sessions.js'
import { getTutors } from '../services/users.js'

const emptyForm = {
  subject: '',
  scheduledAt: '',
  description: '',
  price: '0',
  durationMinutes: '60',
}

function SessionsPage({ currentUser }) {
  const [sessions, setSessions] = useState([])
  const [tutors, setTutors] = useState([])
  const [formValues, setFormValues] = useState(emptyForm)
  const [editingSessionId, setEditingSessionId] = useState(null)
  const [subjectFilter, setSubjectFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')

    try {
      const [sessionsResult, tutorsResult] = await Promise.all([
        getSessions({ subject: subjectFilter, date: dateFilter }),
        getTutors(),
      ])
      setSessions(sessionsResult)
      setTutors(tutorsResult)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsLoading(false)
    }
  }, [dateFilter, subjectFilter])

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
      await loadData()
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const beginEditing = (session) => {
    setEditingSessionId(session.id)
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

  const visibleSessions = currentUser.role === 'tutor'
    ? sessions.filter((session) => session.tutorId === currentUser.id)
    : sessions

  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Sessions</span>
        <h1>Upcoming learning</h1>
        <p>
          {currentUser.role === 'tutor'
            ? 'This is where you will create and manage tutoring sessions.'
            : 'This is where you will browse, filter, and book tutoring sessions.'}
        </p>
      </header>

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}

      {currentUser.role === 'tutor' ? (
        <form className="card form-stack" onSubmit={handleSubmit}>
          <div className="row-start">
            <div className="stack">
              <h2>{editingSessionId ? 'Edit session' : 'Create a session'}</h2>
              <p>Publish a lesson slot with subject, timing, and optional price.</p>
            </div>
            {editingSessionId ? (
              <button className="link-button" type="button" onClick={() => {
                setEditingSessionId(null)
                setFormValues(emptyForm)
              }}>
                Cancel
              </button>
            ) : null}
          </div>

          <div className="session-form-grid">
            <input className="input" placeholder="Subject" value={formValues.subject} onChange={(event) => updateField('subject', event.target.value)} required />
            <input className="input" type="datetime-local" value={formValues.scheduledAt} onChange={(event) => updateField('scheduledAt', event.target.value)} required />
            <input className="input" type="number" min="0" step="1" placeholder="Price" value={formValues.price} onChange={(event) => updateField('price', event.target.value)} />
            <input className="input" type="number" min="15" step="15" placeholder="Duration" value={formValues.durationMinutes} onChange={(event) => updateField('durationMinutes', event.target.value)} />
          </div>

          <textarea className="textarea" placeholder="Describe what students will learn" value={formValues.description} onChange={(event) => updateField('description', event.target.value)} required />
          <button className="button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : editingSessionId ? 'Update session' : 'Create session'}
          </button>
        </form>
      ) : (
        <div className="card stack">
          <h2>Find a tutor</h2>
          <p>Browse tutor specialties, then narrow available sessions by subject or date.</p>
          <div className="session-form-grid">
            <input className="input" placeholder="Search by subject" value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)} />
            <input className="input" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
          </div>
        </div>
      )}

      {currentUser.role === 'student' ? (
        <div className="card-grid">
          {tutors.map((tutor) => (
            <article className="tutor-card stack" key={tutor.id}>
              <div className="row-start">
                <div className="stack">
                  <h3>{tutor.name}</h3>
                  <p>{tutor.bio || 'Tutor profile ready for upcoming bookings.'}</p>
                  <p className="meta">Rating: {tutor.averageRating || 0} / 5 ({tutor.reviewCount || 0})</p>
                </div>
                <span className="role-pill">Tutor</span>
              </div>
              <div className="badge-row">
                {tutor.subjects.map((subject) => (
                  <span className="badge" key={`${tutor.id}-${subject}`}>{subject}</span>
                ))}
              </div>
            </article>
          ))}
        </div>
      ) : null}

      <div className="card-grid">
        {isLoading ? <div className="card"><p>Loading sessions...</p></div> : null}
        {!isLoading && visibleSessions.length === 0 ? (
          <div className="card">
            <p>{currentUser.role === 'tutor' ? 'You have not created any sessions yet.' : 'No sessions match the current filters.'}</p>
          </div>
        ) : null}
        {visibleSessions.map((session) => (
          <SessionCard
            currentUser={currentUser}
            key={session.id}
            onDelete={handleDelete}
            onEdit={beginEditing}
            session={session}
          />
        ))}
      </div>
    </section>
  )
}

export default SessionsPage