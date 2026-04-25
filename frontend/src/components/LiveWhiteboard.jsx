import { useEffect, useRef, useState } from 'react'

import { Excalidraw } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'

const defaultScene = {
  elements: [],
  appState: {
    viewBackgroundColor: '#ffffff',
  },
}

function normalizeSceneData(sceneData) {
  if (!sceneData) {
    return defaultScene
  }

  return {
    elements: Array.isArray(sceneData.elements) ? sceneData.elements : [],
    appState: {
      ...defaultScene.appState,
      ...(sceneData.appState || {}),
    },
  }
}

function toSyncedAppState(appState = {}) {
  return {
    viewBackgroundColor: appState.viewBackgroundColor,
    currentItemStrokeColor: appState.currentItemStrokeColor,
    currentItemBackgroundColor: appState.currentItemBackgroundColor,
    currentItemFillStyle: appState.currentItemFillStyle,
    currentItemStrokeWidth: appState.currentItemStrokeWidth,
    currentItemRoughness: appState.currentItemRoughness,
    currentItemOpacity: appState.currentItemOpacity,
    currentItemFontFamily: appState.currentItemFontFamily,
    currentItemFontSize: appState.currentItemFontSize,
    currentItemTextAlign: appState.currentItemTextAlign,
    currentItemStartArrowhead: appState.currentItemStartArrowhead,
    currentItemEndArrowhead: appState.currentItemEndArrowhead,
    activeTool: appState.activeTool,
  }
}

function toSyncedSceneData(elements = [], appState = {}) {
  return {
    elements: Array.isArray(elements) ? elements : [],
    appState: toSyncedAppState(appState),
  }
}

function serializeSyncedSceneData(sceneData) {
  const normalizedScene = normalizeSceneData(sceneData)
  return JSON.stringify(toSyncedSceneData(normalizedScene.elements, normalizedScene.appState))
}

function LiveWhiteboard({
  canEdit,
  isLive,
  minimal = false,
  onActiveToolChange,
  onApiReady,
  onClearBoard,
  onSceneChange,
  sceneData,
  subtitle,
  theme,
  title,
}) {
  const excalidrawApiRef = useRef(null)
  const isPointerDownRef = useRef(false)
  const lastSerializedSceneRef = useRef('')
  const lastSyncedSceneRef = useRef('')
  const [initialSceneData] = useState(() => normalizeSceneData(sceneData))

  useEffect(() => {
    if (!excalidrawApiRef.current) {
      return
    }

    if (isPointerDownRef.current && canEdit && isLive) {
      return
    }

    const serializedIncomingScene = serializeSyncedSceneData(sceneData)
    if (serializedIncomingScene === lastSyncedSceneRef.current) {
      return
    }

    const normalizedScene = normalizeSceneData(sceneData)
    const serializedScene = JSON.stringify(normalizedScene)

    if (serializedScene === lastSerializedSceneRef.current) {
      return
    }

    lastSerializedSceneRef.current = serializedScene
    lastSyncedSceneRef.current = serializeSyncedSceneData(normalizedScene)
    excalidrawApiRef.current.updateScene(normalizedScene)
  }, [canEdit, isLive, sceneData])

  useEffect(() => {
    const handlePointerUp = () => {
      isPointerDownRef.current = false
    }

    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)

    return () => {
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [])

  const handleChange = (elements, appState) => {
    onActiveToolChange?.(appState?.activeTool?.type || 'selection')

    if (!canEdit || !isLive || !onSceneChange) {
      return
    }

    const syncedScene = toSyncedSceneData(elements, appState)
    const serializedSyncedScene = JSON.stringify(syncedScene)

    if (serializedSyncedScene === lastSyncedSceneRef.current) {
      return
    }

    lastSyncedSceneRef.current = serializedSyncedScene
    onSceneChange(syncedScene)
  }

  return (
    <div className="whiteboard-shell stack">
      {minimal ? null : (
        <div className="whiteboard-toolbar">
          <div className="whiteboard-toolbar__titleblock">
            <span className="eyebrow">Shared meeting canvas</span>
            <h2>{title || 'Meeting whiteboard'}</h2>
            <p>{subtitle || (canEdit ? 'Draw, annotate, and guide the session visually.' : 'Follow the tutor board in view mode.')}</p>
          </div>
          <div className="whiteboard-toolbar__actions">
            {canEdit ? (
              <button className="button-secondary whiteboard-clear" type="button" onClick={onClearBoard}>
                Clear board
              </button>
            ) : null}
          </div>
        </div>
      )}

      <div className={`whiteboard-focus-frame ${minimal ? 'whiteboard-focus-frame--minimal' : ''}`}>
        <div className="whiteboard-stage">
          <div
            className="whiteboard-excalidraw-host"
            onPointerDownCapture={() => {
              isPointerDownRef.current = true
            }}
          >
            <Excalidraw
              excalidrawAPI={(api) => {
                excalidrawApiRef.current = api
                onApiReady?.(api)
              }}
              initialData={initialSceneData}
              onChange={handleChange}
              theme={theme}
              viewModeEnabled={!canEdit || !isLive}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default LiveWhiteboard
