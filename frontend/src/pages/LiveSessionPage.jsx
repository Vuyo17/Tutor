import { startTransition, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Eraser,
  File,
  Hand,
  Mic,
  MousePointer,
  Pen,
  PhoneOff,
  Redo2,
  Share2,
  Square,
  Type,
  Undo2,
  VideoOff,
} from 'lucide-react'

import SessionChatPanel from '../components/SessionChatPanel.jsx'
import { useToast } from '../components/ToastCenter.jsx'
import LiveWhiteboard from '../components/LiveWhiteboard.jsx'
import { getLiveSessionStatus, getSessionById } from '../services/sessions.js'
import { clearWhiteboard, getWhiteboard, saveWhiteboard } from '../services/whiteboard.js'
import { connectSocket, disconnectSocket, getSocket } from '../services/socket.js'

import './LiveSessionPage.css'

const BOARD_FALLBACK_SYNC_MS = 30000
const BOARD_SAVE_THROTTLE_MS = 120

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

function formatElapsedTime(startedAt) {
  const startDate = new Date(startedAt)
  if (Number.isNaN(startDate.getTime())) {
    return '00:00:00'
  }

  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - startDate.getTime()) / 1000))
  const hours = String(Math.floor(elapsedSeconds / 3600)).padStart(2, '0')
  const minutes = String(Math.floor((elapsedSeconds % 3600) / 60)).padStart(2, '0')
  const seconds = String(elapsedSeconds % 60).padStart(2, '0')

  return `${hours}:${minutes}:${seconds}`
}

function getInitials(name) {
  return (name || '')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function LiveSessionPage({ currentUser }) {
  const { pushToast } = useToast()
  const { sessionId } = useParams()
  const [session, setSession] = useState(null)
  const [liveStatus, setLiveStatus] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [boardScene, setBoardScene] = useState(emptyBoardScene)
  const [boardMeta, setBoardMeta] = useState(null)
  const [elapsedLabel, setElapsedLabel] = useState('00:00:00')
  const [activeTool, setActiveTool] = useState('selection')
  const [presenceMap, setPresenceMap] = useState({})
  const [showVideo, setShowVideo] = useState(false)
  const [isHandRaised, setIsHandRaised] = useState(false)
  const filePickerRef = useRef(null)
  const boardMetaRef = useRef(null)
  const whiteboardApiRef = useRef(null)
  const saveTimerRef = useRef(null)
  const pendingSceneRef = useRef(null)
  const isSavingSceneRef = useRef(false)
  const lastSaveAtRef = useRef(0)
  const isLoadingRoomRef = useRef(false)
  const isLoadingWhiteboardRef = useRef(false)
  const hasInitializedBoardToolRef = useRef(false)

  useEffect(() => {
    boardMetaRef.current = boardMeta
  }, [boardMeta])

  const isTutor = currentUser.role === 'tutor'
  const isLive = liveStatus?.status === 'live'
  const canDraw = Boolean(isLive && liveStatus?.canJoin)
  const roomTitle = session?.subject || 'Live session'

  useEffect(() => {
    if (!isLive) {
      hasInitializedBoardToolRef.current = false
    }
  }, [isLive, sessionId])

  useEffect(() => {
    if (!liveStatus?.startedAt) {
      setElapsedLabel('00:00:00')
      return undefined
    }

    const updateElapsed = () => {
      setElapsedLabel(formatElapsedTime(liveStatus.startedAt))
    }

    updateElapsed()
    const intervalId = window.setInterval(updateElapsed, 1000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [liveStatus?.startedAt])

  useEffect(() => {
    let intervalId

    const loadRoom = async () => {
      if (isLoadingRoomRef.current || document.visibilityState !== 'visible') {
        return
      }

      isLoadingRoomRef.current = true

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
      } finally {
        isLoadingRoomRef.current = false
      }
    }

    loadRoom()
    intervalId = window.setInterval(loadRoom, 4000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [currentUser.id, sessionId])

  // Socket.IO — connect when session is live, join room, broadcast whiteboard deltas
  useEffect(() => {
    if (liveStatus?.status !== 'live') {
      return undefined
    }

    const socket = connectSocket()

    socket.emit('join_session', {
      sessionId,
      userId: currentUser.id,
      userName: currentUser.name,
    })

    const handleDelta = (data) => {
      if (data.senderId === currentUser.id) {
        return
      }

      const normalizedScene = normalizeSceneData(data.scene || emptyBoardScene)
      startTransition(() => {
        setBoardScene(normalizedScene)
      })
    }

    const handlePresence = (data) => {
      setPresenceMap((prev) => {
        if (data.action === 'joined') {
          return { ...prev, [data.userId]: data.userName }
        }

        const next = { ...prev }
        delete next[data.userId]
        return next
      })
    }

    socket.on('whiteboard_delta', handleDelta)
    socket.on('presence_update', handlePresence)

    return () => {
      socket.emit('leave_session', {
        sessionId,
        userId: currentUser.id,
        userName: currentUser.name,
      })
      socket.off('whiteboard_delta', handleDelta)
      socket.off('presence_update', handlePresence)
    }
  }, [currentUser.id, currentUser.name, liveStatus?.status, sessionId])

  // Disconnect socket on unmount
  useEffect(() => () => {
    disconnectSocket()
  }, [])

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
      if (isLoadingWhiteboardRef.current || document.visibilityState !== 'visible') {
        return
      }

      isLoadingWhiteboardRef.current = true

      try {
        const whiteboard = await getWhiteboard(sessionId, currentUser.id)

        if (whiteboard.updatedAt && whiteboard.updatedAt === boardMetaRef.current?.updatedAt) {
          return
        }

        const normalizedRemoteScene = normalizeSceneData(whiteboard.data || emptyBoardScene)

        startTransition(() => {
          setBoardScene(normalizedRemoteScene)
          setBoardMeta(whiteboard)
        })
      } catch (error) {
        setErrorMessage(error.message)
      } finally {
        isLoadingWhiteboardRef.current = false
      }
    }

    loadWhiteboard()
    intervalId = window.setInterval(loadWhiteboard, BOARD_FALLBACK_SYNC_MS)

    return () => {
      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [currentUser.id, liveStatus?.status, sessionId])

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

    startTransition(() => {
      setBoardScene(normalizedNextScene)
    })

    if (!canDraw || liveStatus?.status !== 'live') {
      return
    }

    // Real-time broadcast via socket (instant, no throttle)
    const socket = getSocket()
    if (socket?.connected) {
      socket.emit('whiteboard_delta', {
        sessionId,
        senderId: currentUser.id,
        scene: normalizedNextScene,
      })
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
        setBoardMeta(whiteboard)
      })
    } catch (error) {
      setErrorMessage(error.message)
    }
  }

  const participantName = isTutor ? (session?.booking?.studentName || 'Student') : (session?.tutor?.name || 'Tutor')
  const tutorName = session?.tutor?.name || 'Tutor'
  const studentName = session?.booking?.studentName || 'Student'

  const selectTool = (toolType) => {
    if (!canDraw || !whiteboardApiRef.current) {
      return
    }

    const api = whiteboardApiRef.current

    if (typeof api.setActiveTool === 'function') {
      api.setActiveTool({ type: toolType, locked: false })
      setActiveTool(toolType)
      return
    }

    if (typeof api.getAppState === 'function' && typeof api.updateScene === 'function') {
      const currentAppState = api.getAppState()
      api.updateScene({
        appState: {
          ...currentAppState,
          activeTool: {
            ...currentAppState.activeTool,
            type: toolType,
            customType: null,
            locked: false,
          },
        },
      })
      setActiveTool(toolType)
    }
  }

  const triggerUndo = () => {
    if (!canDraw || !whiteboardApiRef.current) {
      return
    }

    const api = whiteboardApiRef.current
    if (typeof api.history?.undo === 'function') {
      api.history.undo()
      return
    }

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
  }

  const triggerRedo = () => {
    if (!canDraw || !whiteboardApiRef.current) {
      return
    }

    const api = whiteboardApiRef.current
    if (typeof api.history?.redo === 'function') {
      api.history.redo()
      return
    }

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }))
  }

  const handleShareScreen = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      pushToast({
        kind: 'error',
        title: 'Screen share unavailable',
        message: 'Your browser does not support screen sharing in this environment.',
      })
      return
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
      stream.getTracks().forEach((track) => track.stop())
      pushToast({
        kind: 'success',
        title: 'Screen shared',
        message: 'Your screen share request was accepted.',
      })
    } catch {
      pushToast({
        kind: 'warning',
        title: 'Screen share canceled',
        message: 'You canceled the screen share prompt.',
      })
    }
  }

  const handlePickFile = () => {
    filePickerRef.current?.click()
  }

  const handleFileSelected = (event) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    pushToast({
      kind: 'info',
      title: 'File attached',
      message: `${file.name} is ready to share in chat.`,
    })

    event.target.value = ''
  }

  const handleRaiseHand = () => {
    setIsHandRaised((prev) => {
      const next = !prev
      pushToast({
        kind: next ? 'warning' : 'info',
        title: next ? 'Hand raised' : 'Hand lowered',
        message: next
          ? 'Your tutor has been notified that you need attention.'
          : 'You are back in regular participation mode.',
      })
      return next
    })
  }

  return (
    <section className="live-session-layout-shell">
      {errorMessage ? <div className="error-banner live-session-error">{errorMessage}</div> : null}

      <header className="live-header-strip">
        <div className="live-header-left">
          <span className="live-dot" />
          <strong>LIVE</strong>
          <h1>{roomTitle}</h1>
          <span>{`${tutorName} & ${studentName}`}</span>
        </div>
        <div className="live-header-right">
          <span>{elapsedLabel}</span>
          <span className="live-recording-pill">Recording</span>
        </div>
      </header>

      <div className="live-main-grid">
        <aside className="live-left-dock" aria-label="Whiteboard tools">
          <button type="button" className={activeTool === 'selection' ? 'is-active' : ''} onClick={() => selectTool('selection')} disabled={!canDraw}><MousePointer size={18} strokeWidth={2} /></button>
          <button type="button" className={activeTool === 'freedraw' ? 'is-active' : ''} onClick={() => selectTool('freedraw')} disabled={!canDraw}><Pen size={18} strokeWidth={2} /></button>
          <button type="button" className={activeTool === 'eraser' ? 'is-active' : ''} onClick={() => selectTool('eraser')} disabled={!canDraw}><Eraser size={18} strokeWidth={2} /></button>
          <button type="button" className={activeTool === 'text' ? 'is-active' : ''} onClick={() => selectTool('text')} disabled={!canDraw}><Type size={18} strokeWidth={2} /></button>
          <button type="button" className={activeTool === 'rectangle' ? 'is-active' : ''} onClick={() => selectTool('rectangle')} disabled={!canDraw}><Square size={18} strokeWidth={2} /></button>
          <button type="button" className={activeTool === 'hand' ? 'is-active' : ''} onClick={() => selectTool('hand')} disabled={!canDraw}><Hand size={18} strokeWidth={2} /></button>
          <div className="live-left-dock-divider" />
          <button type="button" onClick={triggerUndo} disabled={!canDraw}><Undo2 size={18} strokeWidth={2} /></button>
          <button type="button" onClick={triggerRedo} disabled={!canDraw}><Redo2 size={18} strokeWidth={2} /></button>
        </aside>

        <section className="live-board-stage-shell">
          {isLive ? (
            <LiveWhiteboard
              canEdit={canDraw}
              isLive={isLive}
              minimal
              onActiveToolChange={setActiveTool}
              onApiReady={(api) => {
                whiteboardApiRef.current = api
                setActiveTool(api?.getAppState?.()?.activeTool?.type || 'selection')
                if (canDraw && !hasInitializedBoardToolRef.current && typeof api?.setActiveTool === 'function') {
                  hasInitializedBoardToolRef.current = true
                  api.setActiveTool({ type: 'freedraw', locked: false })
                  setActiveTool('freedraw')
                }
              }}
              onClearBoard={handleClearBoard}
              onSceneChange={handleSceneChange}
              sceneData={boardScene}
              theme="light"
            />
          ) : (
            <div className="live-waiting-card">
              <strong>Waiting for session start</strong>
              <p>
                {isTutor
                  ? 'Start the session from the details page to unlock the live workspace.'
                  : 'Your tutor needs to start the session before the whiteboard becomes active.'}
              </p>
            </div>
          )}
        </section>

        <aside className="live-right-rail">
          {showVideo ? (
            <section className="live-jitsi-panel">
              <div className="live-jitsi-header">
                <span>VIDEO CALL</span>
                <button type="button" className="live-jitsi-close" onClick={() => setShowVideo(false)}>✕</button>
              </div>
              <iframe
                allow="camera; microphone; display-capture; autoplay; clipboard-write"
                allowFullScreen
                className="live-jitsi-frame"
                src={`https://meet.jit.si/tutorflow-${sessionId}#userInfo.displayName="${encodeURIComponent(currentUser.name)}"&config.startWithVideoMuted=false&config.startWithAudioMuted=false&interfaceConfig.SHOW_JITSI_WATERMARK=false&interfaceConfig.TOOLBAR_BUTTONS=[]`}
                title="Video call"
              />
            </section>
          ) : (
            <section className="live-video-stack">
              <article className="live-video-card is-tutor">
                <div className="live-video-avatar">
                  {getInitials(tutorName)}
                  {Object.values(presenceMap).length > 0 && <span className="live-presence-dot" />}
                </div>
                <div className="live-video-caption">{tutorName} · Tutor</div>
              </article>

              <article className="live-video-card is-student is-active">
                <div className="live-video-avatar">
                  {getInitials(studentName)}
                  <span className="live-presence-dot" />
                </div>
                <div className="live-video-caption">You</div>
              </article>
            </section>
          )}

          <section className="live-chat-shell">
            <header>
              <span>CHAT</span>
            </header>
            <SessionChatPanel currentUser={currentUser} minimal sessionId={sessionId} />
          </section>
        </aside>
      </div>

      <footer className="live-bottom-controls">
        <button
          type="button"
          className={showVideo ? 'is-active' : ''}
          onClick={() => setShowVideo((v) => !v)}
        >
          <Mic size={16} strokeWidth={2} />
          {showVideo ? 'In call' : 'Join call'}
        </button>
        <button
          type="button"
          className={showVideo ? 'is-danger-soft' : ''}
          onClick={() => setShowVideo((v) => !v)}
        >
          <VideoOff size={16} strokeWidth={2} />
          {showVideo ? 'End call' : 'Video call'}
        </button>
        <button type="button" onClick={handleShareScreen}><Share2 size={16} strokeWidth={2} />Share screen</button>
        <button type="button" onClick={handlePickFile}><File size={16} strokeWidth={2} />Files</button>
        <button type="button" className={isHandRaised ? 'is-active' : ''} onClick={handleRaiseHand}><Hand size={16} strokeWidth={2} />{isHandRaised ? 'Hand raised' : 'Raise hand'}</button>
        <Link to={`/sessions/${sessionId}`}><PhoneOff size={16} strokeWidth={2} />Leave session</Link>
      </footer>

      <input
        ref={filePickerRef}
        type="file"
        className="live-hidden-helper"
        onChange={handleFileSelected}
      />

      <div className="live-hidden-helper">{participantName}</div>
    </section>
  )
}

export default LiveSessionPage
