import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { bookSession } from '../services/bookings.js'
import { createReview, getReviews } from '../services/reviews.js'
import { getLiveSessionStatus, getSessionById, startLiveSession } from '../services/sessions.js'

function formatSessionTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'full',
    timeStyle: 'short',
  })
}

function SessionDetailsPage({ currentUser }) {
  const navigate = useNavigate()
  const { sessionId } = useParams()
  const [session, setSession] = useState(null)
  const [liveStatus, setLiveStatus] = useState(null)
  const [reviews, setReviews] = useState([])
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isBooking, setIsBooking] = useState(false)
  const [isStartingLiveSession, setIsStartingLiveSession] = useState(false)
  const [reviewForm, setReviewForm] = useState({ rating: '5', comment: '' })

  useEffect(() => {
    const loadSession = async () => {
      try {
        const sessionResult = await getSessionById(sessionId)
        setSession(sessionResult)
        if (sessionResult.booking && (currentUser.id === sessionResult.tutorId || currentUser.id === sessionResult.booking.studentId)) {
          const statusResult = await getLiveSessionStatus(sessionId, currentUser.id)
          setLiveStatus(statusResult)
        } else {
          setLiveStatus(null)
        }
        if (sessionResult.tutor?.id) {
          const reviewResults = await getReviews(sessionResult.tutor.id)
          setReviews(reviewResults)
        }
      } catch (error) {
        setErrorMessage(error.message)
      }
    }

    loadSession()
  }, [currentUser.id, sessionId])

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
      if (updatedSession.booking && updatedSession.booking.studentId === currentUser.id) {
        const statusResult = await getLiveSessionStatus(sessionId, currentUser.id)
        setLiveStatus(statusResult)
      }
      setSuccessMessage('Session booked successfully. You can now access the session chat.')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsBooking(false)
    }
  }

  const handleStartLiveSession = async () => {
    setIsStartingLiveSession(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const result = await startLiveSession(sessionId, currentUser.id)
      setSession(result.session)
      setLiveStatus(result.status)
      navigate(`/sessions/${sessionId}/live`)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsStartingLiveSession(false)
    }
  }

  const isBookedByCurrentStudent = session?.booking?.studentId === currentUser.id
  const isBookedByAnotherStudent = Boolean(session?.booking) && !isBookedByCurrentStudent
  const sessionHasEnded = session ? new Date(session.scheduledAt) <= new Date() : false
  const hasSubmittedReview = reviews.some((review) => review.sessionId === sessionId && review.studentId === currentUser.id)
  const isTutorOwner = session?.tutorId === currentUser.id
  const canAccessLiveSession = Boolean(liveStatus?.canJoin)
  const canStartLiveSession = Boolean(liveStatus?.canStart) && !liveStatus?.startedAt

  const handleReviewSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await createReview({
        sessionId,
        tutorId: session.tutor.id,
        studentId: currentUser.id,
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment,
      })

      const updatedReviews = await getReviews(session.tutor.id)
      setReviews(updatedReviews)
      const refreshedSession = await getSessionById(sessionId)
      setSession(refreshedSession)
      setReviewForm({ rating: '5', comment: '' })
      setSuccessMessage('Review submitted.')
    } catch (error) {
      setErrorMessage(error.message)
    }
  }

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
          <p className="meta">Tutor rating: {session.tutor?.averageRating || 0} / 5 ({session.tutor?.reviewCount || 0} reviews)</p>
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
          {session.liveSession?.startedAt ? (
            <div className="success-banner">Live session started. Participants can join now.</div>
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
          {currentUser.role === 'student' && isBookedByCurrentStudent && sessionHasEnded && !hasSubmittedReview ? (
            <form className="form-stack" onSubmit={handleReviewSubmit}>
              <h3>Rate this tutor</h3>
              <select className="select" value={reviewForm.rating} onChange={(event) => setReviewForm((currentForm) => ({ ...currentForm, rating: event.target.value }))}>
                <option value="5">5 stars</option>
                <option value="4">4 stars</option>
                <option value="3">3 stars</option>
                <option value="2">2 stars</option>
                <option value="1">1 star</option>
              </select>
              <textarea className="textarea" placeholder="Share your feedback" value={reviewForm.comment} onChange={(event) => setReviewForm((currentForm) => ({ ...currentForm, comment: event.target.value }))} />
              <button className="button" type="submit">Submit review</button>
            </form>
          ) : null}
          <div className="button-group">
            {isTutorOwner && session.booking && !session.liveSession?.startedAt ? (
              <button className="button" type="button" disabled={isStartingLiveSession || !canStartLiveSession} onClick={handleStartLiveSession}>
                {isStartingLiveSession ? 'Starting session...' : 'Start session'}
              </button>
            ) : null}
            {canAccessLiveSession ? (
              <Link className="button-secondary" to={`/sessions/${session.id}/live`}>
                {currentUser.role === 'tutor' ? 'Open live room' : 'Join session'}
              </Link>
            ) : null}
            {currentUser.role === 'student' && session.tutor?.id ? (
              <Link className="button-secondary" to={`/messages?with=${session.tutor.id}`}>
                Message tutor
              </Link>
            ) : null}
            {session.tutor?.id ? (
              <Link className="button-secondary" to={`/tutors/${session.tutor.id}`}>
                View tutor profile
              </Link>
            ) : null}
          </div>
          {currentUser.role === 'student' && isBookedByCurrentStudent && !session.liveSession?.startedAt ? (
            <p className="meta">Your tutor can start the live room once they are ready.</p>
          ) : null}
          {reviews.length > 0 ? (
            <div className="stack">
              <h3>Reviews</h3>
              {reviews.map((review) => (
                <article className="chat-bubble" key={review.id}>
                  <strong>{review.studentName}</strong>
                  <p>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</p>
                  <p>{review.comment || 'No written feedback provided.'}</p>
                </article>
              ))}
            </div>
          ) : null}
          <Link className="link-button" to={`/sessions/${session.id}/chat`}>Open session chat</Link>
        </div>
      ) : null}
    </section>
  )
}

export default SessionDetailsPage