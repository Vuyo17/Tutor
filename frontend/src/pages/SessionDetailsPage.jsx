import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { bookSession, payForBooking } from '../services/bookings.js'
import { createReview, getReviews } from '../services/reviews.js'
import { getLiveSessionStatus, getSessionById, startLiveSession } from '../services/sessions.js'

function formatSessionTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'full',
    timeStyle: 'short',
  })
}

function PaymentModal({ session, booking, currentUser, onPaid, onClose }) {
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242')
  const [expiry, setExpiry] = useState('12/28')
  const [cvv, setCvv] = useState('123')
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState('')

  const handlePay = async (e) => {
    e.preventDefault()
    setIsProcessing(true)
    setError('')

    try {
      // Simulate payment processing delay (no real gateway in demo)
      await new Promise((res) => setTimeout(res, 1200))
      const result = await payForBooking(booking.id, currentUser.id)
      onPaid(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="payment-modal-overlay">
      <div className="payment-modal card stack">
        <div className="payment-modal-header">
          <h2>Complete payment</h2>
          <button type="button" className="payment-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="payment-summary">
          <p className="payment-summary-subject">{session.subject}</p>
          <p className="payment-summary-amount">${Number(session.price || 0).toFixed(2)}</p>
          <p className="payment-summary-meta">{session.durationMinutes} min session · {formatSessionTime(session.scheduledAt)}</p>
        </div>
        {error && <div className="error-banner">{error}</div>}
        <form className="form-stack" onSubmit={handlePay}>
          <label className="form-label">
            Card number
            <input className="input" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} placeholder="1234 5678 9012 3456" required />
          </label>
          <div className="payment-card-row">
            <label className="form-label">
              Expiry
              <input className="input" value={expiry} onChange={(e) => setExpiry(e.target.value)} placeholder="MM/YY" required />
            </label>
            <label className="form-label">
              CVV
              <input className="input" value={cvv} onChange={(e) => setCvv(e.target.value)} placeholder="123" required />
            </label>
          </div>
          <p className="helper-text">This is a demo — no real card data is processed.</p>
          <button className="button" type="submit" disabled={isProcessing}>
            {isProcessing ? 'Processing...' : `Pay $${Number(session.price || 0).toFixed(2)}`}
          </button>
        </form>
      </div>
    </div>
  )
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
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [pendingBooking, setPendingBooking] = useState(null)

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
      const result = await bookSession({
        sessionId,
        studentId: currentUser.id,
      })
      const { booking, session: updatedSession } = result
      setSession(updatedSession)

      if (updatedSession.booking && updatedSession.booking.studentId === currentUser.id) {
        const statusResult = await getLiveSessionStatus(sessionId, currentUser.id)
        setLiveStatus(statusResult)
      }

      // If session has a price, show payment modal
      if (Number(updatedSession.price || 0) > 0 && booking?.paymentStatus === 'pending') {
        setPendingBooking(booking)
        setShowPaymentModal(true)
      } else {
        setSuccessMessage('Session booked successfully. You can now access the session chat.')
      }
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsBooking(false)
    }
  }

  const handlePaymentComplete = async (result) => {
    setShowPaymentModal(false)
    setPendingBooking(null)
    const refreshed = await getSessionById(sessionId)
    setSession(refreshed)
    setSuccessMessage(`Payment confirmed! $${Number(session?.price || 0).toFixed(2)} paid. Your session is confirmed.`)
  }

  const handleStartLiveSession = async () => {
    setIsStartingLiveSession(true)
    setErrorMessage('')

    try {
      const result = await startLiveSession(sessionId, currentUser.id)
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
      {showPaymentModal && session && pendingBooking ? (
        <PaymentModal
          booking={pendingBooking}
          currentUser={currentUser}
          session={session}
          onClose={() => setShowPaymentModal(false)}
          onPaid={handlePaymentComplete}
        />
      ) : null}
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
          <p className="meta">
            <span className="inline-stars">
              {[1,2,3,4,5].map((n) => (
                <span key={n} className={n <= Math.round(session.tutor?.averageRating || 0) ? 'star star--filled' : 'star'}>★</span>
              ))}
            </span>
            {' '}{(session.tutor?.averageRating || 0).toFixed(1)} / 5 ({session.tutor?.reviewCount || 0} reviews)
          </p>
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
                  ? (
                    <>
                      You have booked this session.
                      {' '}
                      {session.booking.paymentStatus === 'paid' && <span className="badge badge--success">✓ Paid</span>}
                      {session.booking.paymentStatus === 'pending' && <span className="badge badge--warning">Payment pending</span>}
                    </>
                  )
                  : 'This session is no longer available.'}
            </p>
          ) : null}
          {currentUser.role === 'student' && isBookedByCurrentStudent && session.booking?.paymentStatus === 'pending' ? (
            <button
              className="button"
              type="button"
              onClick={() => {
                setPendingBooking(session.booking)
                setShowPaymentModal(true)
              }}
            >
              Complete payment — ${Number(session.price || 0).toFixed(2)}
            </button>
          ) : null}
          {session.liveSession?.startedAt ? (
            <div className="success-banner">Live session started. Participants can join now.</div>
          ) : null}
          {currentUser.role === 'student' && !session.booking ? (
            <button className="button" type="button" disabled={isBooking} onClick={handleBooking}>
              {isBooking ? 'Booking...' : Number(session.price || 0) > 0 ? `Book & pay — $${Number(session.price).toFixed(2)}` : 'Book session (free)'}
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
              <div className="star-picker" role="group" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`star-picker-btn${Number(reviewForm.rating) >= n ? ' star-picker-btn--on' : ''}`}
                    onClick={() => setReviewForm((f) => ({ ...f, rating: String(n) }))}
                    aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  >
                    ★
                  </button>
                ))}
                <span className="star-picker-label">{reviewForm.rating} / 5</span>
              </div>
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
                  <p className="review-stars">
                    {[1,2,3,4,5].map((n) => (
                      <span key={n} className={n <= review.rating ? 'star star--filled' : 'star'}>★</span>
                    ))}
                  </p>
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