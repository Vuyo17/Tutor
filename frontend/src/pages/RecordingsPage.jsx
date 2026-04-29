import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { useToast } from '../components/ToastCenter.jsx'
import { getRecordings } from '../services/recordings.js'

import './RecordingsPage.css'

const STUDENT_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Sessions', to: '/sessions' },
  { label: 'Calendar', to: '/calendar' },
  { label: 'Messages', to: '/messages' },
  { label: 'Recordings', to: '/recordings' },
]

const TUTOR_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Sessions', to: '/sessions' },
  { label: 'Calendar', to: '/calendar' },
  { label: 'Messages', to: '/messages' },
  { label: 'Recordings', to: '/recordings' },
]

function getInitials(name) {
  return (name || '')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '--'
  }
  return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

function RecordingsPage({ currentUser }) {
  const { pushToast } = useToast()
  const [recordings, setRecordings] = useState([])
  const [selectedRecordingId, setSelectedRecordingId] = useState('')
  const [query, setQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  const navItems = currentUser.role === 'tutor' ? TUTOR_NAV_ITEMS : STUDENT_NAV_ITEMS
  const avatarInitials = getInitials(currentUser.name)

  useEffect(() => {
    const load = async () => {
      setIsLoading(true)
      setErrorMessage('')
      try {
        const result = await getRecordings(currentUser.id, currentUser.role)
        setRecordings(result)
        if (result[0]) {
          setSelectedRecordingId(result[0].id)
        }
      } catch (error) {
        setErrorMessage(error.message)
      } finally {
        setIsLoading(false)
      }
    }

    load()
  }, [currentUser.id, currentUser.role])

  const filteredRecordings = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery) {
      return recordings
    }

    return recordings.filter((item) => (
      item.subject.toLowerCase().includes(normalizedQuery)
      || (item.studentName || '').toLowerCase().includes(normalizedQuery)
      || (item.tutorName || '').toLowerCase().includes(normalizedQuery)
    ))
  }, [query, recordings])

  const selectedRecording = filteredRecordings.find((item) => item.id === selectedRecordingId) || filteredRecordings[0] || null

  const counterpartId = selectedRecording
    ? (currentUser.role === 'tutor' ? selectedRecording.studentId : selectedRecording.tutorId)
    : ''

  const counterpartName = selectedRecording
    ? (currentUser.role === 'tutor' ? selectedRecording.studentName : selectedRecording.tutorName)
    : ''

  const downloadSummary = () => {
    if (!selectedRecording) {
      return
    }

    const summary = [
      `TutorFlow Recording Summary`,
      `Recording ID: ${selectedRecording.id}`,
      `Subject: ${selectedRecording.subject}`,
      `Tutor: ${selectedRecording.tutorName}`,
      `Student: ${selectedRecording.studentName}`,
      `Started: ${formatDate(selectedRecording.startedAt)}`,
      `Ended: ${formatDate(selectedRecording.endedAt)}`,
      `Duration: ${selectedRecording.durationMinutes} minutes`,
      `Whiteboard elements captured: ${selectedRecording.whiteboardElementCount || 0}`,
    ].join('\n')

    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${selectedRecording.subject.replace(/\s+/g, '_').toLowerCase()}_summary.txt`
    anchor.click()
    URL.revokeObjectURL(url)

    pushToast({
      kind: 'success',
      title: 'Summary downloaded',
      message: `Saved summary for ${selectedRecording.subject}.`,
    })
  }

  return (
    <section className="recordings-page">
      <header className="recordings-topbar">
        <div className="recordings-brand-block">
          <div className="recordings-brand-mark">T</div>
          <strong>TutorHub</strong>
        </div>

        <nav className="recordings-nav" aria-label="Recordings navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              className={({ isActive }) => (isActive ? 'is-active' : '')}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="recordings-avatar" title="Current user">{avatarInitials}</div>
      </header>

      <div className="recordings-body">
        <header className="recordings-header-row">
          <div>
            <h1>Recordings</h1>
            <p>Completed live sessions are auto-archived here for review and follow-up.</p>
          </div>
          <input
            className="recordings-search"
            placeholder="Search by subject or participant"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </header>

        {errorMessage ? <div className="recordings-error">{errorMessage}</div> : null}
        {isLoading ? <div className="recordings-empty">Loading recordings...</div> : null}

        {!isLoading ? (
          <div className="recordings-grid">
            <aside className="recordings-list">
              {filteredRecordings.length === 0 ? <p className="recordings-empty">No recordings found.</p> : null}
              {filteredRecordings.map((recording) => (
                <button
                  key={recording.id}
                  type="button"
                  className={`recordings-item${selectedRecording?.id === recording.id ? ' is-active' : ''}`}
                  onClick={() => setSelectedRecordingId(recording.id)}
                >
                  <strong>{recording.subject}</strong>
                  <span>{formatDate(recording.endedAt || recording.createdAt)}</span>
                  <span>{recording.durationMinutes} min • {recording.status}</span>
                </button>
              ))}
            </aside>

            <article className="recordings-details">
              {selectedRecording ? (
                <>
                  <header>
                    <span className="recordings-status-pill">{selectedRecording.status}</span>
                    <h2>{selectedRecording.subject}</h2>
                    <p>{formatDate(selectedRecording.startedAt)} to {formatDate(selectedRecording.endedAt)}</p>
                  </header>

                  <dl className="recordings-metadata">
                    <div>
                      <dt>Tutor</dt>
                      <dd>{selectedRecording.tutorName}</dd>
                    </div>
                    <div>
                      <dt>Student</dt>
                      <dd>{selectedRecording.studentName}</dd>
                    </div>
                    <div>
                      <dt>Duration</dt>
                      <dd>{selectedRecording.durationMinutes} minutes</dd>
                    </div>
                    <div>
                      <dt>Whiteboard Capture</dt>
                      <dd>{selectedRecording.whiteboardElementCount || 0} elements</dd>
                    </div>
                  </dl>

                  <div className="recordings-actions">
                    <Link className="recordings-primary" to={selectedRecording.playbackUrl}>Replay session</Link>
                    <Link className="recordings-secondary" to={`/sessions/${selectedRecording.sessionId}`}>Open session details</Link>
                    <Link className="recordings-secondary" to={counterpartId ? `/messages?with=${counterpartId}` : '/messages'}>
                      Message {counterpartName || 'participant'}
                    </Link>
                    <button type="button" className="recordings-secondary" onClick={downloadSummary}>Download summary</button>
                  </div>
                </>
              ) : (
                <p className="recordings-empty">Select a recording to view details.</p>
              )}
            </article>
          </div>
        ) : null}
      </div>
    </section>
  )
}

export default RecordingsPage
