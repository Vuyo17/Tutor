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

function LiveWhiteboard({ canEdit, isLive, onClearBoard, onSceneChange, sceneData, theme }) {
  const excalidrawApiRef = useRef(null)

  useEffect(() => {
    if (!excalidrawApiRef.current) {
      return
    }

    excalidrawApiRef.current.updateScene(normalizeSceneData(sceneData))
  }, [sceneData])

  const handleChange = (elements, appState) => {
    if (!canEdit || !isLive || !onSceneChange) {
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
      <div className="row-start whiteboard-toolbar">
        <div className="stack">
          <h2>Whiteboard</h2>
          <p>{canEdit ? 'Draw, annotate, and guide the session visually.' : 'Follow the tutor’s board in view mode.'}</p>
        </div>
        {canEdit ? (
          <button className="button-secondary whiteboard-clear" type="button" onClick={onClearBoard}>
            Clear board
          </button>
        ) : null}
      </div>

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
  )
}

export default LiveWhiteboard