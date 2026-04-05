import { startTransition, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Clock3,
  Moon,
  MessageSquare,
  Mic,
  PhoneOff,
  Settings,
  Share2,
  Sun,
  X,
} from 'lucide-react'

import SessionChatPanel from '../components/SessionChatPanel.jsx'
import LiveWhiteboard from '../components/LiveWhiteboard.jsx'
import { getLiveSessionStatus, getSessionById } from '../services/sessions.js'
import { clearWhiteboard, getWhiteboard, saveWhiteboard } from '../services/whiteboard.js'

const BOARD_SYNC_INTERVAL_MS = 250
const BOARD_SAVE_THROTTLE_MS = 120
const BOOK_STORAGE_PREFIX = 'tutorflow-whiteboard-book-'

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

function normalizeSceneData(sceneData) {
  return {
    elements: Array.isArray(sceneData?.elements) ? sceneData.elements : [],
    appState: {
      ...emptyBoardScene.appState,
      ...(sceneData?.appState || {}),
    },
  }
}

function replacePageScene(pages, pageIndex, sceneData) {
  const safePages = Array.isArray(pages) && pages.length > 0 ? pages : [emptyBoardScene]
  const safeIndex = Math.max(0, Math.min(pageIndex, safePages.length - 1))
  const nextPages = [...safePages]
  nextPages[safeIndex] = normalizeSceneData(sceneData)
  return nextPages
}

function LiveSessionPage({ currentUser }) {
  const { sessionId } = useParams()
  const [isChatPaneOpen, setIsChatPaneOpen] = useState(false)
  const [session, setSession] = useState(null)
  const [liveStatus, setLiveStatus] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [boardScene, setBoardScene] = useState(emptyBoardScene)
  const [whiteboardMode, setWhiteboardMode] = useState('infinite')
  const [bookPages, setBookPages] = useState([emptyBoardScene])
  const [bookLinesEnabled, setBookLinesEnabled] = useState(true)
  const [currentBookPage, setCurrentBookPage] = useState(0)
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
  const isTutor = currentUser.role === 'tutor'
  const isLive = liveStatus?.status === 'live'
  const roomTitle = session?.subject || 'Meeting session'
  const activeBookPage = Math.max(0, Math.min(currentBookPage, Math.max(0, bookPages.length - 1)))
  const activeSceneData = whiteboardMode === 'book' ? (bookPages[activeBookPage] || emptyBoardScene) : boardScene

  const roomStyle = {
    '--room-accent': themeConfig.accent,
    '--room-accent-soft': themeConfig.accentSoft,
    '--room-glow': themeConfig.glow,
    '--room-board-background': surfaceConfig.boardBackground,
    '--room-board-border': surfaceConfig.boardBorder,
  }

  useEffect(() => {
    try {
      const rawValue = window.localStorage.getItem(`${BOOK_STORAGE_PREFIX}${sessionId}`)
      if (!rawValue) {
        return
      }

      const parsed = JSON.parse(rawValue)
      const parsedPages = Array.isArray(parsed?.pages) && parsed.pages.length > 0
        ? parsed.pages.map((page) => normalizeSceneData(page))
        : [emptyBoardScene]
      const parsedMode = parsed?.mode === 'book' ? 'book' : 'infinite'
      const parsedPageIndex = Number.isInteger(parsed?.pageIndex)
        ? Math.max(0, Math.min(parsed.pageIndex, parsedPages.length - 1))
        : 0
      const parsedBookLinesEnabled = typeof parsed?.bookLinesEnabled === 'boolean'
        ? parsed.bookLinesEnabled
        : true

      setWhiteboardMode(parsedMode)
      setBookPages(parsedPages)
      setBookLinesEnabled(parsedBookLinesEnabled)
      setCurrentBookPage(parsedPageIndex)
    } catch {
      setWhiteboardMode('infinite')
      setBookPages([emptyBoardScene])
      setBookLinesEnabled(true)
      setCurrentBookPage(0)
    }
  }, [sessionId])

  useEffect(() => {
    const payload = {
      mode: whiteboardMode,
      pages: bookPages,
      bookLinesEnabled,
      pageIndex: activeBookPage,
    }

    window.localStorage.setItem(`${BOOK_STORAGE_PREFIX}${sessionId}`, JSON.stringify(payload))
  }, [activeBookPage, bookLinesEnabled, bookPages, sessionId, whiteboardMode])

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

        const normalizedRemoteScene = normalizeSceneData(whiteboard.data || emptyBoardScene)

        startTransition(() => {
          setBoardScene(normalizedRemoteScene)
          if (whiteboardMode === 'book') {
            setBookPages((currentPages) => replacePageScene(currentPages, activeBookPage, normalizedRemoteScene))
          }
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
  }, [activeBookPage, currentUser.id, currentUser.role, liveStatus?.status, sessionId, whiteboardMode])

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
    const normalizedNextScene = normalizeSceneData(nextScene)

    if (whiteboardMode === 'book') {
      setBookPages((currentPages) => replacePageScene(currentPages, activeBookPage, normalizedNextScene))
    }

    if (currentUser.role !== 'tutor') {
      startTransition(() => {
        setBoardScene(normalizedNextScene)
      })
    }

    if (currentUser.role !== 'tutor' || liveStatus?.status !== 'live') {
      return
    }

    queueSceneSync(normalizedNextScene)
  }

  const handleClearBoard = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
    }

    pendingSceneRef.current = null

    try {
      const whiteboard = await clearWhiteboard(sessionId, currentUser.id)
      const normalizedScene = normalizeSceneData(whiteboard.data || emptyBoardScene)

      startTransition(() => {
        setBoardScene(normalizedScene)
        if (whiteboardMode === 'book') {
          setBookPages((currentPages) => replacePageScene(currentPages, activeBookPage, normalizedScene))
        }
        setBoardMeta(whiteboard)
      })
    } catch (error) {
      setErrorMessage(error.message)
    }
  }

  const isDarkTheme = document.documentElement.dataset.theme === 'dark'

  const handleThemeToggle = () => {
    const nextTheme = isDarkTheme ? 'light' : 'dark'
    document.documentElement.dataset.theme = nextTheme
    window.localStorage.setItem('tutorflow-theme', JSON.stringify(nextTheme))
  }

  const handleModeChange = (nextMode) => {
    if (!isTutor || (nextMode !== 'book' && nextMode !== 'infinite') || nextMode === whiteboardMode) {
      return
    }

    setWhiteboardMode(nextMode)

    const sceneToSync = nextMode === 'book'
      ? normalizeSceneData(bookPages[activeBookPage] || emptyBoardScene)
      : normalizeSceneData(boardScene)

    if (isLive) {
      void queueSceneSync(sceneToSync)
    }
  }

  const handleGoToPage = (targetIndex) => {
    if (!isTutor || whiteboardMode !== 'book') {
      return
    }

    const safeIndex = Math.max(0, Math.min(targetIndex, Math.max(0, bookPages.length - 1)))
    const sceneToSync = normalizeSceneData(bookPages[safeIndex] || emptyBoardScene)

    setCurrentBookPage(safeIndex)
    setBoardScene(sceneToSync)

    if (isLive) {
      void queueSceneSync(sceneToSync)
    }
  }

  const handleAddPage = () => {
    if (!isTutor || whiteboardMode !== 'book') {
      return
    }

    const nextPage = normalizeSceneData(emptyBoardScene)
    setBookPages((currentPages) => {
      const safePages = Array.isArray(currentPages) && currentPages.length > 0 ? currentPages : [emptyBoardScene]
      const appendedPages = [...safePages, nextPage]
      const nextIndex = appendedPages.length - 1
      setCurrentBookPage(nextIndex)
      setBoardScene(nextPage)
      if (isLive) {
        void queueSceneSync(nextPage)
      }
      return appendedPages
    })
  }

  const handleToggleBookLines = () => {
    if (!isTutor || whiteboardMode !== 'book') {
      return
    }

    setBookLinesEnabled((currentValue) => !currentValue)
  }

  return (
    <section className="page stack live-session-page live-session-page--minimal live-session-studio teams-room" style={roomStyle}>
      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}

      <header className="teams-room__topbar">
        <div className="teams-room__topbar-left">
          <Clock3 size={16} strokeWidth={2} />
          <span>01:31</span>
        </div>

        <div className="teams-room__topbar-right">
          <button className={`teams-room__icon-button ${isChatPaneOpen ? 'is-active' : ''}`} type="button" aria-label="Open chat" onClick={() => setIsChatPaneOpen((currentValue) => !currentValue)}>
            <MessageSquare size={16} strokeWidth={2} />
          </button>
          <div className="teams-room__settings-stack">
            <button className="teams-room__icon-button" type="button" aria-label="Open settings">
              <Settings size={16} strokeWidth={2} />
            </button>
            <button className="teams-room__theme-under-settings" type="button" aria-label="Toggle dark mode" onClick={handleThemeToggle}>
              {isDarkTheme ? <Sun size={12} strokeWidth={2} /> : <Moon size={12} strokeWidth={2} />}
              <span>{isDarkTheme ? 'Light' : 'Dark'}</span>
            </button>
          </div>
          <button className="teams-room__icon-button" type="button" aria-label="Open microphone settings">
            <Mic size={16} strokeWidth={2} />
          </button>
          <button className="teams-room__icon-button" type="button" aria-label="Share screen">
            <Share2 size={16} strokeWidth={2} />
          </button>
          <Link aria-label="Leave session room" className="teams-room__leave-button" to={`/sessions/${sessionId}`}>
            <PhoneOff size={16} strokeWidth={2} />
            Leave
          </Link>
        </div>
      </header>

      <div className="live-session-canvas">
        <section className="live-session-canvas__board">
          {isLive ? (
            <LiveWhiteboard
              bookLinesEnabled={bookLinesEnabled}
              canEdit={isTutor}
              canvasMode={whiteboardMode}
              currentPage={activeBookPage}
              isLive={isLive}
              minimal
              onAddPage={handleAddPage}
              onClearBoard={handleClearBoard}
              onModeChange={handleModeChange}
              onNextPage={() => handleGoToPage(activeBookPage + 1)}
              onPreviousPage={() => handleGoToPage(activeBookPage - 1)}
              onSceneChange={handleSceneChange}
              onToggleBookLines={handleToggleBookLines}
              pageCount={bookPages.length}
              sceneData={activeSceneData}
              theme={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
            />
          ) : (
            <div className="live-panel-placeholder live-panel-placeholder--fullscreen">
              <strong>Waiting for session start</strong>
              <p>
                {isTutor
                  ? 'Start the session from the details page to unlock the live workspace.'
                  : 'Your tutor needs to start the session before the whiteboard becomes active.'}
              </p>
            </div>
          )}
        </section>

        <aside className={`teams-room__chat-panel ${isChatPaneOpen ? 'is-open' : 'is-closed'}`}>
          <div className="teams-room__chat-header">
            <div className="teams-room__chat-title">
              <span className="eyebrow">Session chat</span>
              <h2>{roomTitle}</h2>
            </div>
            <button className="teams-room__icon-button teams-room__icon-button--light" type="button" aria-label="Close chat" onClick={() => setIsChatPaneOpen(false)}>
              <X size={15} strokeWidth={2} />
            </button>
          </div>
          <SessionChatPanel currentUser={currentUser} minimal sessionId={sessionId} />
        </aside>
      </div>
    </section>
  )
}

export default LiveSessionPage