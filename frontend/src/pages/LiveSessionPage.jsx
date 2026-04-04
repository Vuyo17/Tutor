import { startTransition, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Activity,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  SlidersHorizontal,
  Users,
} from 'lucide-react'

import SessionChatPanel from '../components/SessionChatPanel.jsx'
import useLocalStorage from '../hooks/useLocalStorage.js'
import LiveWhiteboard from '../components/LiveWhiteboard.jsx'
import { getLiveSessionStatus, getSessionById } from '../services/sessions.js'
import { clearWhiteboard, getWhiteboard, saveWhiteboard } from '../services/whiteboard.js'

const BOARD_SYNC_INTERVAL_MS = 250
const BOARD_SAVE_THROTTLE_MS = 120

const CONTEXT_TABS = [
  { key: 'chat', label: 'Chat', icon: MessageSquare },
  { key: 'activity', label: 'Activity', icon: Activity },
  { key: 'notes', label: 'Notes', icon: FileText },
]

const RAIL_SECTIONS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'participants', label: 'Participants', icon: Users },
  { key: 'resources', label: 'Resources', icon: FolderOpen },
  { key: 'settings', label: 'Settings', icon: SlidersHorizontal },
]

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

const ROOM_LAYOUTS = {
  split: 'Split view',
  focus: 'Board focus',
  stacked: 'Stacked',
}

const defaultRoomPreferences = {
  theme: 'slate',
  boardSurface: 'canvas',
  showChat: true,
  showOverview: false,
  showCustomizer: true,
  layout: 'focus',
}

const emptyBoardScene = {
  elements: [],
  appState: {
    viewBackgroundColor: '#ffffff',
  },
}

function getRailSectionLabel(sectionKey) {
  return RAIL_SECTIONS.find((section) => section.key === sectionKey)?.label || 'Overview'
}

function formatSessionTime(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'full',
    timeStyle: 'short',
  })
}

function LiveSessionPage({ currentUser }) {
  const { sessionId } = useParams()
  const [roomPreferences, setRoomPreferences] = useLocalStorage(
    `tutorflow-room-preferences-${currentUser.id}-${sessionId}`,
    defaultRoomPreferences,
  )
  const [isChatPaneOpen, setIsChatPaneOpen] = useLocalStorage(
    `tutorflow-room-chat-open-${currentUser.id}-${sessionId}`,
    false,
  )
  const [session, setSession] = useState(null)
  const [activeRailSection, setActiveRailSection] = useState('overview')
  const [activeContextTab, setActiveContextTab] = useState('chat')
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

  const resolvedRoomPreferences = {
    ...defaultRoomPreferences,
    ...roomPreferences,
  }

  const themeConfig = ROOM_THEMES[resolvedRoomPreferences.theme] || ROOM_THEMES.slate
  const surfaceConfig = BOARD_SURFACES[resolvedRoomPreferences.boardSurface] || BOARD_SURFACES.paper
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

  const updateRoomPreference = (key, value) => {
    setRoomPreferences((currentPreferences) => ({
      ...currentPreferences,
      [key]: value,
    }))

    if (key === 'showChat' && !value) {
      setIsChatPaneOpen(false)
    }
  }

  const resetRoomPreferences = () => {
    setRoomPreferences(defaultRoomPreferences)
    setIsChatPaneOpen(false)
  }

  const layoutClassName = `live-session-layout live-session-layout--${resolvedRoomPreferences.layout}`
  const shouldShowChatTools = resolvedRoomPreferences.showChat
  const shouldRenderChatPane = resolvedRoomPreferences.showChat
  const shouldShowOverview = resolvedRoomPreferences.showOverview
  const chatPaneClassName = `card stack live-chat-panel live-chat-panel--studio ${isChatPaneOpen ? 'is-open' : 'is-closed'}`
  const roomStatusLabel = liveStatus?.status === 'live' ? 'Active' : 'Standby'
  const ToggleContextPanelIcon = isChatPaneOpen ? PanelRightClose : PanelRightOpen

  return (
    <section className="page stack live-session-page live-session-studio" style={roomStyle}>
      <header className="live-room-topbar">
        <div className="live-room-topbar__titleblock">
          <span className="eyebrow">Session room</span>
          <h1>{session?.subject || 'Session workspace'}</h1>
          <p>{session ? `${session.tutor?.name || 'Tutor'} · ${formatSessionTime(session.scheduledAt)}` : 'Preparing workspace'}</p>
        </div>
        <div className="live-room-topbar__status">
          <span className={`role-pill ${liveStatus?.status === 'live' ? 'live-pill' : ''}`}>{roomStatusLabel}</span>
          <button className="button-secondary studio-chip studio-chip--icon" type="button" onClick={() => updateRoomPreference('showCustomizer', !roomPreferences.showCustomizer)}>
            <SlidersHorizontal size={16} strokeWidth={2} />
            {resolvedRoomPreferences.showCustomizer ? 'Hide controls' : 'Show controls'}
          </button>
          <button className="button-secondary studio-chip studio-chip--icon" type="button" onClick={resetRoomPreferences}>
            <RotateCcw size={16} strokeWidth={2} />
            Reset room
          </button>
          <Link className="button-secondary studio-chip studio-chip--icon" to={`/sessions/${sessionId}`}>
            <LogOut size={16} strokeWidth={2} />
            Leave room
          </Link>
        </div>
      </header>

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}

      <div className="live-room-shell">
        <aside className="live-room-rail">
          <div className="live-room-rail__header">
            <span className="eyebrow">Workspace</span>
          </div>
          {RAIL_SECTIONS.map(({ key, label, icon: Icon }) => (
            <button
              className={`live-room-rail__button ${activeRailSection === key ? 'active' : ''}`}
              key={key}
              type="button"
              onClick={() => setActiveRailSection(key)}
              title={label}
            >
              <Icon aria-hidden="true" size={18} strokeWidth={2} />
              <span>{label}</span>
            </button>
          ))}
        </aside>

        <div className="live-room-workarea">
          {resolvedRoomPreferences.showCustomizer ? (
            <div className="card live-room-toolbar">
              <div className="studio-config-grid">
                <section className="studio-config-card stack">
                  <h3>Panels</h3>
                  <label className="studio-toggle">
                    <input type="checkbox" checked={resolvedRoomPreferences.showOverview} onChange={(event) => updateRoomPreference('showOverview', event.target.checked)} />
                    <span>Show overview strip</span>
                  </label>
                  <label className="studio-toggle">
                    <input type="checkbox" checked={resolvedRoomPreferences.showChat} onChange={(event) => updateRoomPreference('showChat', event.target.checked)} />
                    <span>Enable context panel</span>
                  </label>
                </section>

                <section className="studio-config-card stack">
                  <h3>Layout</h3>
                  <div className="studio-option-row">
                    {Object.entries(ROOM_LAYOUTS).map(([key, label]) => (
                      <button
                        className={`studio-choice ${resolvedRoomPreferences.layout === key ? 'active' : ''}`}
                        key={key}
                        type="button"
                        onClick={() => updateRoomPreference('layout', key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="studio-config-card stack">
                  <h3>Color mood</h3>
                  <div className="studio-option-row">
                    {Object.entries(ROOM_THEMES).map(([key, config]) => (
                      <button
                        className={`studio-swatch ${resolvedRoomPreferences.theme === key ? 'active' : ''}`}
                        key={key}
                        style={{ '--swatch-color': config.accent }}
                        type="button"
                        onClick={() => updateRoomPreference('theme', key)}
                      >
                        <span className="studio-swatch-dot" />
                        {config.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="studio-config-card stack">
                  <h3>Board surface</h3>
                  <div className="studio-option-row">
                    {Object.entries(BOARD_SURFACES).map(([key, config]) => (
                      <button
                        className={`studio-choice ${resolvedRoomPreferences.boardSurface === key ? 'active' : ''}`}
                        key={key}
                        type="button"
                        onClick={() => updateRoomPreference('boardSurface', key)}
                      >
                        {config.label}
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          ) : null}

          {session && shouldShowOverview ? (
            <div className="live-room-overview-strip">
              <div className="participant-chip">
                <strong>Tutor</strong>
                <span>{session.tutor?.name}</span>
              </div>
              <div className="participant-chip">
                <strong>Student</strong>
                <span>{session.booking?.studentName || 'Waiting'}</span>
              </div>
              <div className="participant-chip">
                <strong>Board sync</strong>
                <span>{boardMeta?.updatedAt ? new Date(boardMeta.updatedAt).toLocaleTimeString([], { timeStyle: 'short' }) : 'Waiting'}</span>
              </div>
            </div>
          ) : session ? null : (
            <div className="card"><p>Loading room...</p></div>
          )}

          <div className={layoutClassName}>
            <section className="card stack live-board-panel live-board-panel--studio">
          {shouldShowChatTools ? (
            <div className="live-pane-toggle-row">
              <button className="button-secondary live-pane-toggle live-pane-toggle--icon" type="button" onClick={() => setIsChatPaneOpen((currentValue) => !currentValue)}>
                <ToggleContextPanelIcon size={16} strokeWidth={2} />
                {isChatPaneOpen ? 'Close panel' : 'Open panel'}
              </button>
            </div>
          ) : null}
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

            {shouldRenderChatPane ? (
              <aside className={chatPaneClassName}>
                <div className="live-context-panel__tabs">
                  {CONTEXT_TABS.map(({ key, label, icon: Icon }) => (
                    <button
                      className={`live-context-panel__tab ${activeContextTab === key ? 'active' : ''}`}
                      key={key}
                      type="button"
                      onClick={() => setActiveContextTab(key)}
                    >
                      <Icon aria-hidden="true" size={16} strokeWidth={2} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                {activeContextTab === 'chat' ? (
                  <>
                    <h2>Session chat</h2>
                    {boardMeta?.updatedAt ? (
                      <p className="meta">Whiteboard synced {new Date(boardMeta.updatedAt).toLocaleTimeString([], { timeStyle: 'short' })}</p>
                    ) : null}
                    <button className="link-button live-chat-close" type="button" onClick={() => setIsChatPaneOpen(false)}>
                      Close panel
                    </button>
                    <SessionChatPanel currentUser={currentUser} sessionId={sessionId} />
                  </>
                ) : null}

                {activeContextTab === 'activity' ? (
                  <div className="live-context-panel__body stack">
                    <h2>Activity</h2>
                    <div className="participant-chip">
                      <strong>Status</strong>
                      <span>{roomStatusLabel}</span>
                    </div>
                    <div className="participant-chip">
                      <strong>Focus</strong>
                      <span>{getRailSectionLabel(activeRailSection)}</span>
                    </div>
                    <div className="participant-chip">
                      <strong>Updated</strong>
                      <span>{boardMeta?.updatedAt ? new Date(boardMeta.updatedAt).toLocaleTimeString([], { timeStyle: 'short' }) : 'No board changes yet'}</span>
                    </div>
                  </div>
                ) : null}

                {activeContextTab === 'notes' ? (
                  <div className="live-context-panel__body stack">
                    <h2>Notes</h2>
                    <p className="meta">A dedicated notes surface will be added in the next pass.</p>
                  </div>
                ) : null}

                <Link className="link-button studio-inline-link" to={`/sessions/${sessionId}`}>
                  <LogOut size={14} strokeWidth={2} />
                  Back to session details
                </Link>
              </aside>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

export default LiveSessionPage