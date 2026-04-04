import { startTransition, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  LogOut,
  MessageSquare,
  X,
} from 'lucide-react'

import SessionChatPanel from '../components/SessionChatPanel.jsx'
import LiveWhiteboard from '../components/LiveWhiteboard.jsx'
import { getLiveSessionStatus, getSessionById } from '../services/sessions.js'
import { clearWhiteboard, getWhiteboard, saveWhiteboard } from '../services/whiteboard.js'

const BOARD_SYNC_INTERVAL_MS = 250
const BOARD_SAVE_THROTTLE_MS = 120

const ROOM_THEMES = {
  cobalt: {
    label: 'Cobalt',
    accent: '#2563eb',
    accentSoft: 'rgba(37, 99, 235, 0.12)',
    glow: 'rgba(37, 99, 235, 0.08)',
  },
  slate: {
    label: 'Slate',
    accent: '#475569',
    accentSoft: 'rgba(71, 85, 105, 0.12)',
    glow: 'rgba(71, 85, 105, 0.08)',
  },
  forest: {
    label: 'Forest',
    accent: '#15803d',
    accentSoft: 'rgba(21, 128, 61, 0.12)',
    glow: 'rgba(21, 128, 61, 0.08)',
  },
  plum: {
    label: 'Plum',
    accent: '#7c3aed',
    accentSoft: 'rgba(124, 58, 237, 0.12)',
    glow: 'rgba(124, 58, 237, 0.08)',
  },
}

const BOARD_SURFACES = {
  paper: {
    label: 'Paper',
    boardBackground: '#ffffff',
    boardBorder: '#d7dde7',
  },
  canvas: {
    label: 'Canvas',
    boardBackground: '#f8fafc',
    boardBorder: '#dbe4f0',
  },
  slate: {
    label: 'Slate',
    boardBackground: '#111827',
    boardBorder: '#334155',
  },
}

const emptyBoardScene = {
  elements: [],
  appState: {
    viewBackgroundColor: '#ffffff',
  },
}

function LiveSessionPage({ currentUser }) {
  const { sessionId } = useParams()
  const [isChatPaneOpen, setIsChatPaneOpen] = useState(false)
  const [session, setSession] = useState(null)
  const [liveStatus, setLiveStatus] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [boardScene, setBoardScene] = useState(emptyBoardScene)
  const [boardMeta, setBoardMeta] = useState(null)
  const boardMetaRef = useRef(null)
  const saveTimerRef = useRef(null)
  const pendingSceneRef = useRef(null)
  const isSavingSceneRef = useRef(false)
  const lastSaveAtRef = useRef(0)

  useEffect(() => {
    boardMetaRef.current = boardMeta
  }, [boardMeta])

  const themeConfig = ROOM_THEMES.slate
  const surfaceConfig = BOARD_SURFACES.canvas
  const roomStyle = {
    '--room-accent': themeConfig.accent,
    '--room-accent-soft': themeConfig.accentSoft,
    '--room-glow': themeConfig.glow,
    '--room-board-background': surfaceConfig.boardBackground,
    '--room-board-border': surfaceConfig.boardBorder,
  }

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

        if (whiteboard.updatedAt && whiteboard.updatedAt === boardMetaRef.current?.updatedAt) {
          return
        }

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
      intervalId = window.setInterval(loadWhiteboard, BOARD_SYNC_INTERVAL_MS)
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

  const flushSceneUpdate = async () => {
    if (isSavingSceneRef.current || !pendingSceneRef.current) {
      return
    }

    const sceneToSave = pendingSceneRef.current
    pendingSceneRef.current = null
    isSavingSceneRef.current = true

    try {
      const whiteboard = await saveWhiteboard(sessionId, currentUser.id, sceneToSave)
      lastSaveAtRef.current = Date.now()
      setBoardMeta(whiteboard)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      isSavingSceneRef.current = false

      if (pendingSceneRef.current) {
        const elapsed = Date.now() - lastSaveAtRef.current
        const delay = Math.max(0, BOARD_SAVE_THROTTLE_MS - elapsed)

        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current)
        }

        saveTimerRef.current = window.setTimeout(() => {
          void flushSceneUpdate()
        }, delay)
      }
    }
  }

  const queueSceneSync = (nextScene) => {
    pendingSceneRef.current = nextScene

    const elapsed = Date.now() - lastSaveAtRef.current
    if (elapsed >= BOARD_SAVE_THROTTLE_MS && !isSavingSceneRef.current) {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current)
      }

      void flushSceneUpdate()
      return
    }

    const delay = Math.max(0, BOARD_SAVE_THROTTLE_MS - elapsed)
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
    }

    saveTimerRef.current = window.setTimeout(() => {
      void flushSceneUpdate()
    }, delay)
  }

  const handleSceneChange = (nextScene) => {
    if (currentUser.role !== 'tutor') {
      startTransition(() => {
        setBoardScene(nextScene)
      })
    }

    if (currentUser.role !== 'tutor' || liveStatus?.status !== 'live') {
      return
    }

    queueSceneSync(nextScene)
  }

  const handleClearBoard = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
    }

    pendingSceneRef.current = null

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

  const chatPaneClassName = `card stack live-chat-panel live-chat-panel--studio ${isChatPaneOpen ? 'is-open' : 'is-closed'}`

  return (
    <section className="page stack live-session-page live-session-page--minimal live-session-studio" style={roomStyle}>
      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}

      <div className="live-session-actions">
        <Link aria-label="Leave session room" className="live-session-icon-button" to={`/sessions/${sessionId}`}>
          <LogOut size={18} strokeWidth={2} />
        </Link>
        <button aria-label={isChatPaneOpen ? 'Close chat' : 'Open chat'} className="live-session-icon-button" type="button" onClick={() => setIsChatPaneOpen((currentValue) => !currentValue)}>
          <MessageSquare size={18} strokeWidth={2} />
        </button>
      </div>

      <div className="live-session-canvas">
        <section className="live-session-canvas__board">
          {liveStatus?.status === 'live' ? (
            <LiveWhiteboard
              canEdit={currentUser.role === 'tutor'}
              isLive={liveStatus?.status === 'live'}
              minimal
              onClearBoard={handleClearBoard}
              onSceneChange={handleSceneChange}
              sceneData={boardScene}
              theme={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
            />
          ) : (
            <div className="live-panel-placeholder live-panel-placeholder--fullscreen">
              <strong>Waiting for session start</strong>
              <p>
                {currentUser.role === 'tutor'
                  ? 'Start the session from the details page to unlock the live workspace.'
                  : 'Your tutor needs to start the session before the whiteboard becomes active.'}
              </p>
            </div>
          )}
        </section>

        <aside className={chatPaneClassName}>
          <div className="live-chat-panel__header">
            <div className="live-chat-panel__titleblock">
              <span className="eyebrow">Session chat</span>
              <h2>{session?.subject || 'Conversation'}</h2>
            </div>
            <button aria-label="Close chat" className="live-chat-close-button" type="button" onClick={() => setIsChatPaneOpen(false)}>
              <X size={18} strokeWidth={2} />
            </button>
          </div>
          <SessionChatPanel currentUser={currentUser} sessionId={sessionId} />
        </aside>
      </div>
    </section>
  )
}

export default LiveSessionPage