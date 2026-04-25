import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { getUserById } from '../services/users.js'

import './TutorProfilePage.css'

function StarRating({ rating, max = 5 }) {
  return (
    <span className="star-rating" aria-label={`${rating} out of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => {
        const filled = i + 1 <= Math.round(rating)
        return <span key={i} className={filled ? 'star star--filled' : 'star'}>{filled ? '★' : '☆'}</span>
      })}
    </span>
  )
}

function getInitials(name) {
  return (name || '')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function formatDate(value) {
  return new Date(value).toLocaleDateString([], { dateStyle: 'medium' })
}

function TutorProfilePage({ currentUser }) {
  const { tutorId } = useParams()
  const [tutor, setTutor] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getUserById(tutorId)
      .then(setTutor)
      .catch((e) => setError(e.message))
  }, [tutorId])

  if (error) {
    return (
      <div className="tutor-profile-shell">
        <div className="error-banner">{error}</div>
        <Link to="/sessions" className="button-secondary">Back to sessions</Link>
      </div>
    )
  }

  if (!tutor) {
    return <div className="tutor-profile-shell tutor-profile-loading">Loading profile…</div>
  }

  const upcoming = (tutor.sessions || []).filter((s) => new Date(s.scheduledAt) > new Date())

  return (
    <div className="tutor-profile-shell">
      <div className="tutor-profile-content">
        <Link to="/sessions" className="tutor-profile-back">← Back to sessions</Link>

        <div className="tutor-profile-hero">
          <div className="tutor-profile-avatar">{getInitials(tutor.name)}</div>
          <div className="tutor-profile-hero-info">
            <h1>{tutor.name}</h1>
            <div className="tutor-profile-meta">
              <StarRating rating={tutor.averageRating || 0} />
              <span>{tutor.averageRating?.toFixed(1) || '—'} ({tutor.reviewCount || 0} reviews)</span>
            </div>
            <div className="tutor-profile-subjects">
              {(tutor.subjects || []).map((s) => (
                <span key={s} className="badge">{s}</span>
              ))}
            </div>
          </div>
          {currentUser.role === 'student' && (
            <Link className="button tutor-profile-message-btn" to={`/messages?with=${tutor.id}`}>
              Message
            </Link>
          )}
        </div>

        <div className="tutor-profile-grid">
          <section className="tutor-profile-section">
            <h2>About</h2>
            <p>{tutor.bio || 'This tutor hasn\'t added a bio yet.'}</p>
          </section>

          <section className="tutor-profile-section">
            <h2>Upcoming sessions</h2>
            {upcoming.length === 0 ? (
              <p className="tutor-profile-empty">No upcoming sessions scheduled.</p>
            ) : (
              <div className="tutor-profile-sessions">
                {upcoming.slice(0, 6).map((session) => (
                  <Link key={session.id} to={`/sessions/${session.id}`} className="tutor-profile-session-card">
                    <div className="tutor-profile-session-date">
                      <span className="tutor-profile-session-month">{new Date(session.scheduledAt).toLocaleDateString([], { month: 'short' }).toUpperCase()}</span>
                      <span className="tutor-profile-session-day">{new Date(session.scheduledAt).getDate()}</span>
                    </div>
                    <div className="tutor-profile-session-info">
                      <strong>{session.subject}</strong>
                      <span>{session.durationMinutes} min · {Number(session.price || 0) > 0 ? `$${Number(session.price).toFixed(0)}` : 'Free'}</span>
                    </div>
                    {session.booking ? (
                      <span className="badge">Booked</span>
                    ) : (
                      <span className="badge tutor-profile-open-badge">Open</span>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="tutor-profile-section tutor-profile-section--full">
            <h2>Reviews ({tutor.reviewCount || 0})</h2>
            {(tutor.reviews || []).length === 0 ? (
              <p className="tutor-profile-empty">No reviews yet.</p>
            ) : (
              <div className="tutor-profile-reviews">
                {tutor.reviews.map((review) => (
                  <article key={review.id} className="tutor-profile-review-card">
                    <div className="tutor-profile-review-header">
                      <strong>{review.studentName}</strong>
                      <StarRating rating={review.rating} />
                      <span className="tutor-profile-review-date">{formatDate(review.createdAt)}</span>
                    </div>
                    {review.comment ? <p>{review.comment}</p> : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

export default TutorProfilePage
