import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const defaultScene = {
  elements: [],
  appState: {
    viewBackgroundColor: '#ffffff',
    scrollX: 0,
    scrollY: 0,
  },
}

const TOOL_DEFAULTS = {
  freedraw: { color: '#1f2937', strokeWidth: 3 },
  rectangle: { color: '#4338ca', strokeWidth: 3 },
  text: { color: '#111827', fontSize: 24 },
}

function createId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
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

function serializeScene(sceneData) {
  return JSON.stringify(normalizeSceneData(sceneData))
}

function cloneScene(sceneData) {
  return JSON.parse(serializeScene(sceneData))
}

function getActiveToolType(value) {
  if (typeof value === 'string') {
    return value
  }

  return value?.type || 'selection'
}

function getPointOnBoard(event, pan) {
  const bounds = event.currentTarget.getBoundingClientRect()

  return {
    x: event.clientX - bounds.left - pan.x,
    y: event.clientY - bounds.top - pan.y,
  }
}

function distanceToSegment(point, start, end) {
  const dx = end.x - start.x
  const dy = end.y - start.y

  if (dx === 0 && dy === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y)
  }

  const factor = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy)))
  const projection = {
    x: start.x + factor * dx,
    y: start.y + factor * dy,
  }

  return Math.hypot(point.x - projection.x, point.y - projection.y)
}

function strokeHitTest(element, point, padding = 16) {
  const points = Array.isArray(element.points) ? element.points : []

  if (points.length < 2) {
    return false
  }

  for (let index = 1; index < points.length; index += 1) {
    if (distanceToSegment(point, points[index - 1], points[index]) <= padding) {
      return true
    }
  }

  return false
}

function rectangleHitTest(element, point, padding = 14) {
  const x = Math.min(element.x || 0, (element.x || 0) + (element.width || 0)) - padding
  const y = Math.min(element.y || 0, (element.y || 0) + (element.height || 0)) - padding
  const width = Math.abs(element.width || 0) + padding * 2
  const height = Math.abs(element.height || 0) + padding * 2

  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height
}

function textHitTest(element, point, padding = 14) {
  const lines = String(element.text || '').split('\n')
  const fontSize = element.fontSize || TOOL_DEFAULTS.text.fontSize
  const width = Math.max(...lines.map((line) => line.length), 1) * fontSize * 0.58
  const height = lines.length * (fontSize + 6)

  return point.x >= element.x - padding
    && point.x <= element.x + width + padding
    && point.y >= element.y - fontSize - padding
    && point.y <= element.y + height + padding
}

function findErasableElementIndex(elements, point) {
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index]

    if (element?.isDeleted) {
      continue
    }

    if (element?.type === 'stroke' && strokeHitTest(element, point)) {
      return index
    }

    if (element?.type === 'rectangle' && rectangleHitTest(element, point)) {
      return index
    }

    if (element?.type === 'text' && textHitTest(element, point)) {
      return index
    }
  }

  return -1
}

function buildSvgPath(points = []) {
  if (points.length === 0) {
    return ''
  }

  return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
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
  title,
}) {
  const interactionRef = useRef(null)
  const historyUndoRef = useRef([])
  const historyRedoRef = useRef([])
  const localSceneRef = useRef(normalizeSceneData(sceneData))
  const activeToolRef = useRef('selection')
  const panRef = useRef({ x: 0, y: 0 })
  const lastIncomingSceneRef = useRef(serializeScene(sceneData))
  const apiRef = useRef(null)
  const [localScene, setLocalScene] = useState(() => normalizeSceneData(sceneData))
  const [activeTool, setActiveTool] = useState('selection')
  const [pan, setPan] = useState(() => ({
    x: Number(sceneData?.appState?.scrollX) || 0,
    y: Number(sceneData?.appState?.scrollY) || 0,
  }))
  const [draftElement, setDraftElement] = useState(null)

  const visibleElements = useMemo(
    () => localScene.elements.filter((element) => !element?.isDeleted),
    [localScene.elements],
  )

  const applyLocalScene = useCallback((nextScene) => {
    const normalizedScene = normalizeSceneData(nextScene)
    localSceneRef.current = normalizedScene
    lastIncomingSceneRef.current = serializeScene(normalizedScene)
    setLocalScene(normalizedScene)

    const nextPan = {
      x: Number(normalizedScene.appState.scrollX) || 0,
      y: Number(normalizedScene.appState.scrollY) || 0,
    }

    panRef.current = nextPan
    setPan(nextPan)
  }, [])

  const emitSceneChange = useCallback((nextScene, options = {}) => {
    const normalizedScene = normalizeSceneData(nextScene)

    if (options.recordHistory) {
      historyUndoRef.current.push(options.historyBase ? cloneScene(options.historyBase) : cloneScene(localSceneRef.current))
      historyRedoRef.current = []
    }

    applyLocalScene(normalizedScene)
    onSceneChange?.(normalizedScene)
  }, [applyLocalScene, onSceneChange])

  const eraseAtPoint = useCallback((point, interactionState = null) => {
    const targetIndex = findErasableElementIndex(localSceneRef.current.elements, point)

    if (targetIndex < 0) {
      return false
    }

    const nextScene = {
      ...localSceneRef.current,
      elements: localSceneRef.current.elements.filter((_, index) => index !== targetIndex),
    }

    emitSceneChange(nextScene, interactionState?.hasRecordedHistory
      ? {}
      : {
          recordHistory: true,
          historyBase: interactionState?.historyBase,
        })

    if (interactionState) {
      interactionState.hasRecordedHistory = true
    }

    return true
  }, [emitSceneChange])

  useEffect(() => {
    if (interactionRef.current) {
      return
    }

    const serializedIncoming = serializeScene(sceneData)

    if (serializedIncoming === lastIncomingSceneRef.current) {
      return
    }

    const frameId = window.requestAnimationFrame(() => {
      applyLocalScene(sceneData)
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [applyLocalScene, sceneData])

  useEffect(() => {
    activeToolRef.current = activeTool
    onActiveToolChange?.(activeTool)
  }, [activeTool, onActiveToolChange])

  useEffect(() => {
    panRef.current = pan
  }, [pan])

  useEffect(() => {
    apiRef.current = {
      setActiveTool: ({ type }) => {
        setActiveTool(type || 'selection')
      },
      getAppState: () => ({
        activeTool: { type: activeToolRef.current },
        scrollX: panRef.current.x,
        scrollY: panRef.current.y,
      }),
      updateScene: ({ appState, elements }) => {
        const nextScene = {
          ...localSceneRef.current,
          appState: {
            ...localSceneRef.current.appState,
            ...(appState || {}),
          },
          elements: Array.isArray(elements) ? elements : localSceneRef.current.elements,
        }

        if (appState?.activeTool) {
          setActiveTool(getActiveToolType(appState.activeTool))
        }

        applyLocalScene(nextScene)
      },
      history: {
        undo: () => {
          const previousScene = historyUndoRef.current.pop()

          if (!previousScene) {
            return
          }

          historyRedoRef.current.push(cloneScene(localSceneRef.current))
          emitSceneChange(previousScene)
        },
        redo: () => {
          const nextScene = historyRedoRef.current.pop()

          if (!nextScene) {
            return
          }

          historyUndoRef.current.push(cloneScene(localSceneRef.current))
          emitSceneChange(nextScene)
        },
      },
    }

    onApiReady?.(apiRef.current)
  }, [applyLocalScene, emitSceneChange, onApiReady])

  const commitTextElement = (point) => {
    const userText = window.prompt('Type your note for the board:')

    if (!userText?.trim()) {
      return
    }

    emitSceneChange(
      {
        ...localSceneRef.current,
        elements: [
          ...localSceneRef.current.elements,
          {
            id: createId('text'),
            type: 'text',
            x: point.x,
            y: point.y,
            text: userText.trim(),
            color: TOOL_DEFAULTS.text.color,
            fontSize: TOOL_DEFAULTS.text.fontSize,
          },
        ],
      },
      { recordHistory: true },
    )
  }

  const handlePointerDown = (event) => {
    if (!isLive) {
      return
    }

    const point = getPointOnBoard(event, panRef.current)
    const currentTool = activeToolRef.current

    if (!canEdit || currentTool === 'selection' || currentTool === 'hand') {
      interactionRef.current = {
        mode: 'pan',
        startX: event.clientX,
        startY: event.clientY,
        originPan: panRef.current,
      }
      return
    }

    if (currentTool === 'freedraw') {
      interactionRef.current = { mode: 'stroke' }
      setDraftElement({
        id: createId('stroke'),
        type: 'stroke',
        points: [point],
        color: TOOL_DEFAULTS.freedraw.color,
        strokeWidth: TOOL_DEFAULTS.freedraw.strokeWidth,
      })
      return
    }

    if (currentTool === 'rectangle') {
      interactionRef.current = { mode: 'rectangle', origin: point }
      setDraftElement({
        id: createId('rectangle'),
        type: 'rectangle',
        x: point.x,
        y: point.y,
        width: 0,
        height: 0,
        color: TOOL_DEFAULTS.rectangle.color,
        strokeWidth: TOOL_DEFAULTS.rectangle.strokeWidth,
      })
      return
    }

    if (currentTool === 'eraser') {
      interactionRef.current = {
        mode: 'eraser',
        historyBase: cloneScene(localSceneRef.current),
        hasRecordedHistory: false,
      }
      eraseAtPoint(point, interactionRef.current)
      return
    }

    if (currentTool === 'text') {
      commitTextElement(point)
    }
  }

  const handlePointerMove = (event) => {
    const interaction = interactionRef.current

    if (!interaction) {
      return
    }

    if (interaction.mode === 'pan') {
      setPan({
        x: interaction.originPan.x + (event.clientX - interaction.startX),
        y: interaction.originPan.y + (event.clientY - interaction.startY),
      })
      return
    }

    const point = getPointOnBoard(event, panRef.current)

    if (interaction.mode === 'stroke') {
      setDraftElement((currentDraft) => (currentDraft
        ? {
            ...currentDraft,
            points: [...currentDraft.points, point],
          }
        : currentDraft))
      return
    }

    if (interaction.mode === 'rectangle') {
      setDraftElement((currentDraft) => (currentDraft
        ? {
            ...currentDraft,
            width: point.x - interaction.origin.x,
            height: point.y - interaction.origin.y,
          }
        : currentDraft))
      return
    }

    if (interaction.mode === 'eraser') {
      eraseAtPoint(point, interaction)
    }
  }

  const handlePointerUp = () => {
    const interaction = interactionRef.current
    interactionRef.current = null

    if (!interaction) {
      return
    }

    if (interaction.mode === 'pan') {
      const nextScene = {
        ...localSceneRef.current,
        appState: {
          ...localSceneRef.current.appState,
          scrollX: panRef.current.x,
          scrollY: panRef.current.y,
        },
      }

      emitSceneChange(nextScene)
      return
    }

    if (interaction.mode === 'eraser') {
      return
    }

    if (!draftElement) {
      return
    }

    if (interaction.mode === 'stroke' && draftElement.points.length > 1) {
      emitSceneChange(
        {
          ...localSceneRef.current,
          elements: [...localSceneRef.current.elements, draftElement],
        },
        { recordHistory: true },
      )
    }

    if (interaction.mode === 'rectangle' && Math.abs(draftElement.width) > 4 && Math.abs(draftElement.height) > 4) {
      emitSceneChange(
        {
          ...localSceneRef.current,
          elements: [...localSceneRef.current.elements, draftElement],
        },
        { recordHistory: true },
      )
    }

    setDraftElement(null)
  }

  return (
    <div className="whiteboard-shell stack">
      {minimal ? null : (
        <div className="whiteboard-toolbar">
          <div className="whiteboard-toolbar__titleblock">
            <span className="eyebrow">Shared meeting canvas</span>
            <h2>{title || 'Meeting whiteboard'}</h2>
            <p>{subtitle || (canEdit ? 'Sketch, erase, place notes, and pan across the board.' : 'Follow the whiteboard in read-only mode.')}</p>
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
        <div
          className={`whiteboard-stage whiteboard-stage--custom ${canEdit && isLive ? 'is-editable' : 'is-readonly'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <div className="whiteboard-surface">
            <svg className="whiteboard-surface__svg" preserveAspectRatio="none">
              <g transform={`translate(${pan.x} ${pan.y})`}>
                {visibleElements.map((element) => {
                  if (element.type === 'stroke') {
                    return (
                      <path
                        key={element.id}
                        d={buildSvgPath(element.points)}
                        fill="none"
                        stroke={element.color || TOOL_DEFAULTS.freedraw.color}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={element.strokeWidth || TOOL_DEFAULTS.freedraw.strokeWidth}
                      />
                    )
                  }

                  if (element.type === 'rectangle') {
                    return (
                      <rect
                        key={element.id}
                        x={Math.min(element.x, element.x + element.width)}
                        y={Math.min(element.y, element.y + element.height)}
                        width={Math.abs(element.width)}
                        height={Math.abs(element.height)}
                        fill="rgba(67, 56, 202, 0.08)"
                        stroke={element.color || TOOL_DEFAULTS.rectangle.color}
                        strokeWidth={element.strokeWidth || TOOL_DEFAULTS.rectangle.strokeWidth}
                        rx="10"
                      />
                    )
                  }

                  if (element.type === 'text') {
                    return (
                      <text
                        key={element.id}
                        x={element.x}
                        y={element.y}
                        fill={element.color || TOOL_DEFAULTS.text.color}
                        fontFamily="Georgia, serif"
                        fontSize={element.fontSize || TOOL_DEFAULTS.text.fontSize}
                      >
                        {String(element.text || '').split('\n').map((line, index) => (
                          <tspan key={`${element.id}_${index}`} x={element.x} dy={index === 0 ? 0 : (element.fontSize || TOOL_DEFAULTS.text.fontSize) + 6}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                    )
                  }

                  return null
                })}

                {draftElement?.type === 'stroke' ? (
                  <path
                    d={buildSvgPath(draftElement.points)}
                    fill="none"
                    stroke={draftElement.color}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={draftElement.strokeWidth}
                  />
                ) : null}

                {draftElement?.type === 'rectangle' ? (
                  <rect
                    x={Math.min(draftElement.x, draftElement.x + draftElement.width)}
                    y={Math.min(draftElement.y, draftElement.y + draftElement.height)}
                    width={Math.abs(draftElement.width)}
                    height={Math.abs(draftElement.height)}
                    fill="rgba(67, 56, 202, 0.08)"
                    stroke={draftElement.color}
                    strokeWidth={draftElement.strokeWidth}
                    rx="10"
                  />
                ) : null}
              </g>
            </svg>

            <div className="whiteboard-surface__hud">
              <span>{canEdit && isLive ? `Tool: ${activeTool}` : 'Read only'}</span>
              <span>
                {activeTool === 'text'
                  ? 'Click to place text'
                  : activeTool === 'eraser'
                    ? 'Click or drag across items to erase them'
                    : activeTool === 'selection' || activeTool === 'hand'
                      ? 'Drag to pan across the board'
                      : 'Click and drag to draw'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default LiveWhiteboard
