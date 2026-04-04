import { startTransition, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import SessionChatPanel from '../components/SessionChatPanel.jsx'
import LiveWhiteboard from '../components/LiveWhiteboard.jsx'
import { getLiveSessionStatus, getSessionById } from '../services/sessions.js'
import { clearWhiteboard, getWhiteboard, saveWhiteboard } from '../services/whiteboard.js'

const emptyBoardScene = {
  elements: [],
  appState: {
    viewBackgroundColor: '#ffffff',
  },
}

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
  const [boardScene, setBoardScene] = useState(emptyBoardScene)
  const [boardMeta, setBoardMeta] = useState(null)
  const saveTimerRef = useRef(null)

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

  useEffect(() => {
    if (liveStatus?.status !== 'live') {
      startTransition(() => {
        setBoardScene(emptyBoardScene)
        setBoardMeta(null)
      })
      return undefined
    }

    let intervalId

    const loadWhiteboard = async () => {
      try {
        const whiteboard = await getWhiteboard(sessionId, currentUser.id)
        startTransition(() => {
          setBoardScene(whiteboard.data || emptyBoardScene)
          setBoardMeta(whiteboard)
        })
      } catch (error) {
        setErrorMessage(error.message)
      }
    }

    loadWhiteboard()
    if (currentUser.role !== 'tutor') {
      intervalId = window.setInterval(loadWhiteboard, 1500)
    }

    return () => {
      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [currentUser.id, currentUser.role, liveStatus?.status, sessionId])

  useEffect(() => () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
    }
  }, [])

  const handleSceneChange = (nextScene) => {
    startTransition(() => {
      setBoardScene(nextScene)
    })

    if (currentUser.role !== 'tutor' || liveStatus?.status !== 'live') {
      return
    }

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
    }

    saveTimerRef.current = window.setTimeout(async () => {
      try {
        const whiteboard = await saveWhiteboard(sessionId, currentUser.id, nextScene)
        setBoardMeta(whiteboard)
      } catch (error) {
        setErrorMessage(error.message)
      }
    }, 700)
  }

  const handleClearBoard = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
    }

    try {
      const whiteboard = await clearWhiteboard(sessionId, currentUser.id)
      startTransition(() => {
        setBoardScene(whiteboard.data || emptyBoardScene)
        setBoardMeta(whiteboard)
      })
    } catch (error) {
      setErrorMessage(error.message)
    }
  }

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
          {session.booking ? (
            <div className="live-overview-grid">
              <div className="participant-chip">
                <strong>Tutor</strong>
                <span>{session.tutor?.name}</span>
              </div>
              <div className="participant-chip">
                <strong>Student</strong>
                <span>{session.booking.studentName}</span>
              </div>
              <div className="participant-chip">
                <strong>Board sync</strong>
                <span>{boardMeta?.updatedAt ? new Date(boardMeta.updatedAt).toLocaleTimeString([], { timeStyle: 'short' }) : 'Waiting'}</span>
              </div>
            </div>
          ) : null}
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
              onClearBoard={handleClearBoard}
              onSceneChange={handleSceneChange}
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
          {boardMeta?.updatedAt ? (
            <p className="meta">Whiteboard synced {new Date(boardMeta.updatedAt).toLocaleTimeString([], { timeStyle: 'short' })}</p>
          ) : null}
          <SessionChatPanel currentUser={currentUser} sessionId={sessionId} />
          <Link className="link-button" to={`/sessions/${sessionId}`}>Back to session details</Link>
        </aside>
      </div>
    </section>
  )
}

export default LiveSessionPage