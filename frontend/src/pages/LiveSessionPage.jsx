import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import LiveWhiteboard from '../components/LiveWhiteboard.jsx'
import { getLiveSessionStatus, getSessionById } from '../services/sessions.js'

function formatSessionTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'full',
    timeStyle: 'short',
  })
}

function LiveSessionPage({ currentUser }) {
  const { sessionId } = useParams()
  const [session, setSession] = useState(null)
  const [liveStatus, setLiveStatus] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [boardScene, setBoardScene] = useState(null)

  useEffect(() => {
    let intervalId

    const loadRoom = async () => {
      try {
        const sessionResult = await getSessionById(sessionId)
        setSession(sessionResult)

        if (!sessionResult.booking || (currentUser.id !== sessionResult.tutorId && currentUser.id !== sessionResult.booking.studentId)) {
          setErrorMessage('Only booked participants can enter this live session room.')
          return
        }

        setErrorMessage('')
        const statusResult = await getLiveSessionStatus(sessionId, currentUser.id)
        setLiveStatus(statusResult)
      } catch (error) {
        setErrorMessage(error.message)
      }
    }

    loadRoom()
    intervalId = window.setInterval(loadRoom, 4000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [currentUser.id, sessionId])

  return (
    <section className="page stack live-session-page">
      <header className="page-header">
        <span className="eyebrow">Live session</span>
        <h1>Session room</h1>
        <p>Shared tutoring space for the booked tutor and student.</p>
      </header>

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}

      {session ? (
        <div className="card stack live-session-overview">
          <div className="row-start">
            <div className="stack">
              <span className="badge">{session.subject}</span>
              <h2>{session.tutor?.name || 'Live session'}</h2>
              <p className="meta">{formatSessionTime(session.scheduledAt)} · {session.durationMinutes} mins</p>
            </div>
            <span className={`role-pill ${liveStatus?.status === 'live' ? 'live-pill' : ''}`}>
              {liveStatus?.status === 'live' ? 'Live' : 'Scheduled'}
            </span>
          </div>
          <p>{session.description}</p>
          {session.booking ? <p className="meta">Tutor: {session.tutor?.name} · Student: {session.booking.studentName}</p> : null}
        </div>
      ) : (
        <div className="card"><p>Loading room...</p></div>
      )}

      <div className="live-session-layout">
        <section className="card stack live-board-panel">
          {liveStatus?.status === 'live' ? (
            <LiveWhiteboard
              canEdit={currentUser.role === 'tutor'}
              isLive={liveStatus?.status === 'live'}
              onClearBoard={() => setBoardScene({ elements: [], appState: { viewBackgroundColor: '#ffffff' } })}
              onSceneChange={setBoardScene}
              sceneData={boardScene}
              theme={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
            />
          ) : (
            <div className="live-panel-placeholder">
              <strong>Waiting for session start</strong>
              <p>
                {currentUser.role === 'tutor'
                  ? 'Start the session from the details page to unlock the live workspace.'
                  : 'Your tutor needs to start the session before the whiteboard becomes active.'}
              </p>
            </div>
          )}
        </section>

        <aside className="card stack live-chat-panel">
          <h2>Session chat</h2>
          <div className="live-panel-placeholder compact">
            <strong>Chat panel reserved</strong>
            <p>Session messages will be embedded into this room in a later step.</p>
          </div>
          <Link className="link-button" to={`/sessions/${sessionId}`}>Back to session details</Link>
        </aside>
      </div>
    </section>
  )
}

export default LiveSessionPage