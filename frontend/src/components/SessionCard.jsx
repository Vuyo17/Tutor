import { Link } from 'react-router-dom'

function formatSessionTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function SessionCard({ currentUser, onDelete, onEdit, session }) {
  const isBooked = Boolean(session.booking)
  const isLive = Boolean(session.liveSession?.startedAt)
  const canOpenLiveRoom = currentUser.role === 'tutor'
    ? session.tutorId === currentUser.id && isLive
    : session.booking?.studentId === currentUser.id && isLive

  return (
    <article className="card stack">
      <div className="row-start">
        <div className="stack">
          <span className="badge">{session.subject}</span>
          <h3>{session.tutor?.name || 'Tutor unavailable'}</h3>
          <p className="meta">{formatSessionTime(session.scheduledAt)} · {session.durationMinutes} mins</p>
          <p className="meta">
            <span className="inline-stars">
              {[1,2,3,4,5].map((n) => (
                <span key={n} className={n <= Math.round(session.tutor?.averageRating || 0) ? 'star star--filled' : 'star'}>★</span>
              ))}
            </span>
            {' '}{(session.tutor?.averageRating || 0).toFixed(1)} ({session.tutor?.reviewCount || 0})
          </p>
        </div>
        <div className="stack" style={{ alignItems: 'flex-end' }}>
          <span className="role-pill">${Number(session.price || 0).toFixed(0)}</span>
          <span className="meta">{isLive ? 'Live now' : isBooked ? 'Booked' : 'Available'}</span>
        </div>
      </div>
      <p>{session.description}</p>
      <div className="badge-row">
        {isLive ? <span className="badge">Live room active</span> : null}
        {isBooked && !isLive ? <span className="badge">Booked session</span> : null}
      </div>
      <div className="badge-row">
        {(session.tutor?.subjects || []).map((subject) => (
          <span className="badge" key={`${session.id}-${subject}`}>{subject}</span>
        ))}
      </div>
      <div className="row">
        <div className="stack session-card-actions">
          <Link className="link-button" to={`/sessions/${session.id}`}>View details</Link>
          {canOpenLiveRoom ? <Link className="link-button" to={`/sessions/${session.id}/live`}>Open live room</Link> : null}
        </div>
        {currentUser.role === 'tutor' && session.tutorId === currentUser.id ? (
          <div className="row">
            <button className="link-button" type="button" onClick={() => onEdit(session)}>Edit</button>
            <button className="link-button" type="button" onClick={() => onDelete(session.id)}>Delete</button>
          </div>
        ) : null}
      </div>
    </article>
  )
}

export default SessionCard