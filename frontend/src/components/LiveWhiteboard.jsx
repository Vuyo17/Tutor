import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Infinity as InfinityIcon, PanelLeft, PanelLeftClose, Plus, Rows3 } from 'lucide-react'

import { Excalidraw } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'

const defaultScene = {
  elements: [],
  appState: {
    viewBackgroundColor: '#ffffff',
  },
}

const BOOK_GUIDE_PREFIX = '__book-guide__'
const BOOK_PAGE_WIDTH = 1400
const BOOK_PAGE_HEIGHT = 1980
const BOOK_PAGE_X = -700
const BOOK_PAGE_Y = -990
const BOOK_MARGIN_X = 120
const BOOK_TOP_MARGIN = 140
const BOOK_BOTTOM_MARGIN = 110
const BOOK_LINE_SPACING = 56

function isBookGuideElement(element) {
  return typeof element?.id === 'string' && element.id.startsWith(BOOK_GUIDE_PREFIX)
}

function removeBookGuideElements(elements) {
  if (!Array.isArray(elements)) {
    return []
  }

  return elements.filter((element) => !isBookGuideElement(element))
}

function createGuideRectangleElement({ id, x, y, width, height, strokeColor, backgroundColor, strokeWidth = 1, seed }) {
  return {
    id,
    type: 'rectangle',
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor,
    backgroundColor,
    fillStyle: 'solid',
    strokeWidth,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    roundness: null,
    seed,
    version: 1,
    versionNonce: 1 + seed,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: true,
  }
}

function createGuideLineElements(linesEnabled) {
  const guideElements = [
    createGuideRectangleElement({
      id: `${BOOK_GUIDE_PREFIX}page`,
      x: BOOK_PAGE_X,
      y: BOOK_PAGE_Y,
      width: BOOK_PAGE_WIDTH,
      height: BOOK_PAGE_HEIGHT,
      strokeColor: '#cbd5e1',
      backgroundColor: '#ffffff',
      strokeWidth: 2,
      seed: 700001,
    }),
    createGuideRectangleElement({
      id: `${BOOK_GUIDE_PREFIX}margin`,
      x: BOOK_PAGE_X + BOOK_MARGIN_X,
      y: BOOK_PAGE_Y + BOOK_TOP_MARGIN,
      width: 1,
      height: BOOK_PAGE_HEIGHT - BOOK_TOP_MARGIN - BOOK_BOTTOM_MARGIN,
      strokeColor: '#fca5a5',
      backgroundColor: '#fca5a5',
      strokeWidth: 1,
      seed: 700002,
    }),
  ]

  if (!linesEnabled) {
    return guideElements
  }

  const lineCount = Math.floor((BOOK_PAGE_HEIGHT - BOOK_TOP_MARGIN - BOOK_BOTTOM_MARGIN) / BOOK_LINE_SPACING)
  for (let lineIndex = 0; lineIndex < lineCount; lineIndex += 1) {
    const y = BOOK_PAGE_Y + BOOK_TOP_MARGIN + lineIndex * BOOK_LINE_SPACING
    guideElements.push(createGuideRectangleElement({
      id: `${BOOK_GUIDE_PREFIX}line-${lineIndex}`,
      x: BOOK_PAGE_X + BOOK_MARGIN_X,
      y,
      width: BOOK_PAGE_WIDTH - BOOK_MARGIN_X - 72,
      height: 1,
      strokeColor: '#93c5fd',
      backgroundColor: '#93c5fd',
      strokeWidth: 1,
      seed: 700100 + lineIndex,
    }))
  }

  return guideElements
}

function applyBookGuides(sceneData, canvasMode, bookLinesEnabled) {
  const normalizedScene = normalizeSceneData(sceneData)
  const nonGuideElements = removeBookGuideElements(normalizedScene.elements)

  if (canvasMode !== 'book') {
    return {
      ...normalizedScene,
      elements: nonGuideElements,
    }
  }

  const guideElements = createGuideLineElements(bookLinesEnabled)

  return {
    ...normalizedScene,
    // Keep guides at the bottom so user strokes/text render on top of the page.
    elements: [...guideElements, ...nonGuideElements],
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

function LiveWhiteboard({
  canEdit,
  canvasMode = 'infinite',
  bookLinesEnabled = true,
  currentPage = 0,
  isLive,
  minimal = false,
  onAddPage,
  onClearBoard,
  onModeChange,
  onToggleBookLines,
  onNextPage,
  onPreviousPage,
  onSceneChange,
  pageCount = 1,
  sceneData,
  subtitle,
  theme,
  title,
}) {
  const excalidrawApiRef = useRef(null)
  const [isInspectorHidden, setIsInspectorHidden] = useState(false)
  const isApplyingSceneRef = useRef(false)
  const isPointerDownRef = useRef(false)
  const lastSerializedSceneRef = useRef('')
  const lastSyncedSceneRef = useRef('')
  const [initialSceneData] = useState(() => applyBookGuides(sceneData, canvasMode, bookLinesEnabled))
  const previousCanvasModeRef = useRef(canvasMode)
  const previousPageRef = useRef(currentPage)

  useEffect(() => {
    if (!excalidrawApiRef.current) {
      return
    }

    if (isPointerDownRef.current && canEdit && isLive && canvasMode === 'book') {
      return
    }

    const serializedIncomingScene = serializeSyncedSceneData(sceneData)
    if (serializedIncomingScene === lastSyncedSceneRef.current) {
      return
    }

    const sceneWithGuides = applyBookGuides(sceneData, canvasMode, bookLinesEnabled)
    const serializedScene = JSON.stringify(sceneWithGuides)

    if (serializedScene === lastSerializedSceneRef.current) {
      return
    }

    isApplyingSceneRef.current = true
    lastSerializedSceneRef.current = serializedScene
    lastSyncedSceneRef.current = serializeSyncedSceneData({
      ...sceneWithGuides,
      elements: removeBookGuideElements(sceneWithGuides.elements),
    })
    excalidrawApiRef.current.updateScene(sceneWithGuides)
    window.requestAnimationFrame(() => {
      isApplyingSceneRef.current = false
    })
  }, [bookLinesEnabled, canEdit, canvasMode, isLive, sceneData])

  useEffect(() => {
    const enteredBookMode = previousCanvasModeRef.current !== 'book' && canvasMode === 'book'
    const changedBookPage = previousPageRef.current !== currentPage

    previousCanvasModeRef.current = canvasMode
    previousPageRef.current = currentPage

    if (!excalidrawApiRef.current || canvasMode !== 'book' || (!enteredBookMode && !changedBookPage)) {
      return
    }

    const sceneWithGuides = applyBookGuides(sceneData, canvasMode, bookLinesEnabled)
    const pageGuideElement = sceneWithGuides.elements.find((element) => element.id === `${BOOK_GUIDE_PREFIX}page`)
    if (!pageGuideElement) {
      return
    }

    window.requestAnimationFrame(() => {
      excalidrawApiRef.current?.scrollToContent(pageGuideElement, {
        fitToViewport: true,
        animate: false,
        minZoom: 1.12,
        maxZoom: 1.2,
      })
    })
  }, [bookLinesEnabled, canvasMode, currentPage, sceneData])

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
    if (isApplyingSceneRef.current || !canEdit || !isLive || !onSceneChange) {
      return
    }

    const syncedScene = toSyncedSceneData(removeBookGuideElements(elements), appState)
    const serializedSyncedScene = JSON.stringify(syncedScene)

    if (serializedSyncedScene === lastSyncedSceneRef.current) {
      return
    }

    lastSyncedSceneRef.current = serializedSyncedScene
    onSceneChange(syncedScene)
  }

  const renderExcalidraw = () => (
    <Excalidraw
      excalidrawAPI={(api) => {
        excalidrawApiRef.current = api
      }}
      initialData={initialSceneData}
      onChange={handleChange}
      theme={theme}
      viewModeEnabled={!canEdit || !isLive}
    />
  )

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
        <div className={`whiteboard-stage ${canvasMode === 'book' ? 'whiteboard-stage--book' : ''} ${isInspectorHidden ? 'whiteboard-stage--inspector-hidden' : ''}`}>
          <div className="whiteboard-canvas-mode-dock">
            <div className="whiteboard-canvas-mode-switch" role="group" aria-label="Canvas mode">
              <button
                className={`whiteboard-canvas-mode-button ${canvasMode === 'infinite' ? 'is-active' : ''}`}
                type="button"
                onClick={() => onModeChange?.('infinite')}
                disabled={!canEdit}
              >
                <InfinityIcon size={14} strokeWidth={2} />
                <span>Infinite</span>
              </button>
              <button
                className={`whiteboard-canvas-mode-button ${canvasMode === 'book' ? 'is-active' : ''}`}
                type="button"
                onClick={() => onModeChange?.('book')}
                disabled={!canEdit}
              >
                <BookOpen size={14} strokeWidth={2} />
                <span>Book</span>
              </button>
            </div>

            {canvasMode === 'book' ? (
              <div className="whiteboard-book-pagination" role="group" aria-label="Book pages">
                <button className="whiteboard-book-pagination__button" type="button" onClick={onPreviousPage} disabled={!canEdit || currentPage <= 0}>
                  <ChevronLeft size={14} strokeWidth={2} />
                </button>
                <span className="whiteboard-book-pagination__label">Page {currentPage + 1} / {Math.max(1, pageCount)}</span>
                <button className="whiteboard-book-pagination__button" type="button" onClick={onNextPage} disabled={!canEdit || currentPage >= Math.max(0, pageCount - 1)}>
                  <ChevronRight size={14} strokeWidth={2} />
                </button>
                <button className="whiteboard-book-pagination__button" type="button" onClick={onAddPage} disabled={!canEdit}>
                  <Plus size={14} strokeWidth={2} />
                </button>
                <button className="whiteboard-book-pagination__button whiteboard-book-pagination__toggle" type="button" onClick={onToggleBookLines} disabled={!canEdit}>
                  <Rows3 size={14} strokeWidth={2} />
                  <span>{bookLinesEnabled ? 'Lines on' : 'Lines off'}</span>
                </button>
              </div>
            ) : null}

            <button
              className="whiteboard-panel-toggle"
              type="button"
              onClick={() => setIsInspectorHidden((currentValue) => !currentValue)}
            >
              {isInspectorHidden ? <PanelLeft size={14} strokeWidth={2} /> : <PanelLeftClose size={14} strokeWidth={2} />}
              <span>{isInspectorHidden ? 'Show panel' : 'Hide panel'}</span>
            </button>
          </div>

          <div
            onPointerDownCapture={() => {
              isPointerDownRef.current = true
            }}
          >
            {renderExcalidraw()}
          </div>
        </div>
      </div>
    </div>
  )
}

export default LiveWhiteboard