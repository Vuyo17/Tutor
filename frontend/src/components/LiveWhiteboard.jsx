import { useEffect, useRef } from 'react'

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

function LiveWhiteboard({ canEdit, isLive, minimal = false, onClearBoard, onSceneChange, sceneData, subtitle, theme, title }) {
  const excalidrawApiRef = useRef(null)
  const isApplyingSceneRef = useRef(false)
  const lastSerializedSceneRef = useRef('')

  useEffect(() => {
    if (!excalidrawApiRef.current) {
      return
    }

    const normalizedScene = normalizeSceneData(sceneData)
    const serializedScene = JSON.stringify(normalizedScene)

    if (serializedScene === lastSerializedSceneRef.current) {
      return
    }

    isApplyingSceneRef.current = true
    lastSerializedSceneRef.current = serializedScene
    excalidrawApiRef.current.updateScene(normalizedScene)
    window.requestAnimationFrame(() => {
      isApplyingSceneRef.current = false
    })
  }, [sceneData])

  const handleChange = (elements, appState) => {
    if (isApplyingSceneRef.current || !canEdit || !isLive || !onSceneChange) {
      return
    }

    onSceneChange({
      elements,
      appState: {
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
      },
    })
  }

  return (
    <div className="whiteboard-shell stack">
      {minimal ? null : (
        <div className="whiteboard-toolbar">
          <div className="whiteboard-toolbar__titleblock">
            <span className="eyebrow">Shared meeting canvas</span>
            <h2>{title || 'Meeting whiteboard'}</h2>
            <p>{subtitle || (canEdit ? 'Draw, annotate, and guide the session visually.' : 'Follow the tutor’s board in view mode.')}</p>
          </div>
          <div className="whiteboard-toolbar__actions">
            <div className="whiteboard-toolbar__meta">
              <span className="whiteboard-meta-pill">{canEdit ? 'Tutor editing' : 'View only'}</span>
              <span className={`whiteboard-meta-pill ${isLive ? 'is-live' : ''}`}>{isLive ? 'Live session' : 'Standby'}</span>
            </div>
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
          <Excalidraw
            excalidrawAPI={(api) => {
              excalidrawApiRef.current = api
            }}
            initialData={normalizeSceneData(sceneData)}
            onChange={handleChange}
            theme={theme}
            viewModeEnabled={!canEdit || !isLive}
          />
        </div>
      </div>
    </div>
  )
}

export default LiveWhiteboard