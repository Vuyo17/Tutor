import { Link } from 'react-router-dom'

function formatSessionTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function SessionCard({ currentUser, onDelete, onEdit, session }) {
  const isBooked = Boolean(session.booking)

  return (
    <article className="card stack">
      <div className="row-start">
        <div className="stack">
          <span className="badge">{session.subject}</span>
          <h3>{session.tutor?.name || 'Tutor unavailable'}</h3>
          <p className="meta">{formatSessionTime(session.scheduledAt)} · {session.durationMinutes} mins</p>
          <p className="meta">Rating: {session.tutor?.averageRating || 0} / 5 ({session.tutor?.reviewCount || 0})</p>
        </div>
        <div className="stack" style={{ alignItems: 'flex-end' }}>
          <span className="role-pill">${Number(session.price || 0).toFixed(0)}</span>
          <span className="meta">{isBooked ? 'Booked' : 'Available'}</span>
        </div>
      </div>
      <p>{session.description}</p>
      <div className="badge-row">
        {(session.tutor?.subjects || []).map((subject) => (
          <span className="badge" key={`${session.id}-${subject}`}>{subject}</span>
        ))}
      </div>
      <div className="row">
        <Link className="link-button" to={`/sessions/${session.id}`}>View details</Link>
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