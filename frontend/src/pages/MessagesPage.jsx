import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useSearchParams } from 'react-router-dom'
import { Send } from 'lucide-react'

import { connectSocket } from '../services/socket.js'
import { getConversations, getConversationThread, sendDirectMessage } from '../services/directMessages.js'
import { getTutors } from '../services/users.js'

import './MessagesPage.css'

const STUDENT_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Sessions', to: '/sessions' },
  { label: 'Messages', to: '/messages' },
  { label: 'Recordings', to: '/recordings' },
]

const TUTOR_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Sessions', to: '/sessions' },
  { label: 'My students', to: '/dashboard' },
  { label: 'Messages', to: '/messages' },
  { label: 'Recordings', to: '/recordings' },
]

function getInitials(name) {
  return (name || '')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function MessagesPage({ currentUser }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [conversations, setConversations] = useState([])
  const [activeMessages, setActiveMessages] = useState([])
  const [activeOther, setActiveOther] = useState(null)
  const [text, setText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [tutors, setTutors] = useState([])
  const [showNewConvo, setShowNewConvo] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)
  const navItems = currentUser.role === 'tutor' ? TUTOR_NAV_ITEMS : STUDENT_NAV_ITEMS

  const withParam = searchParams.get('with')

  useEffect(() => {
    loadConversations()

    const socket = connectSocket()
    socket.emit('register_user', { userId: currentUser.id })

    const handleDM = (data) => {
      const msg = data.message
      if (msg.senderId === activeOther?.id || msg.receiverId === activeOther?.id) {
        setActiveMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev
          return [...prev, msg]
        })
      }
      loadConversations()
    }

    socket.on('direct_message', handleDM)

    return () => {
      socket.off('direct_message', handleDM)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id, activeOther?.id])

  useEffect(() => {
    if (withParam) {
      openConversation({ id: withParam })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withParam])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [activeMessages])

  useEffect(() => {
    if (currentUser.role === 'student') {
      getTutors().then(setTutors).catch(() => {})
    }
  }, [currentUser.role])

  async function loadConversations() {
    try {
      const result = await getConversations(currentUser.id)
      setConversations(result)
    } catch {
      // silent
    }
  }

  async function openConversation(other) {
    setActiveOther(other)
    setError('')

    try {
      const msgs = await getConversationThread(currentUser.id, other.id)
      setActiveMessages(msgs)
      await loadConversations()
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleSend(event) {
    event.preventDefault()
    if (!text.trim() || !activeOther) return

    setIsSending(true)
    try {
      const msg = await sendDirectMessage({
        senderId: currentUser.id,
        receiverId: activeOther.id,
        content: text.trim(),
      })
      setText('')
      setActiveMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev
        return [...prev, msg]
      })
      await loadConversations()
    } catch (e) {
      setError(e.message)
    } finally {
      setIsSending(false)
    }
  }

  async function startNewConvo(tutor) {
    setShowNewConvo(false)
    setSearchParams({ with: tutor.id })
    await openConversation({ id: tutor.id, name: tutor.name })
  }

  return (
    <div className="messages-shell">
      <nav className="dash-sidebar">
        <div className="dash-sidebar__brand">TutorFlow</div>
        {navItems.map((item) => (
          <NavLink key={item.to + item.label} to={item.to} className={({ isActive }) => `dash-sidebar__link${isActive ? ' is-active' : ''}`}>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <main className="messages-main">
        <div className="messages-conversations-panel">
          <div className="messages-conversations-header">
            <h2>Messages</h2>
            {currentUser.role === 'student' && (
              <button type="button" className="button button--sm" onClick={() => setShowNewConvo((v) => !v)}>
                + New
              </button>
            )}
          </div>

          {showNewConvo && tutors.length > 0 && (
            <div className="messages-new-convo">
              <p className="eyebrow">Choose a tutor</p>
              {tutors.map((tutor) => (
                <button
                  key={tutor.id}
                  type="button"
                  className="messages-tutor-row"
                  onClick={() => startNewConvo(tutor)}
                >
                  <span className="messages-avatar">{getInitials(tutor.name)}</span>
                  <span>{tutor.name}</span>
                </button>
              ))}
            </div>
          )}

          <div className="messages-convo-list">
            {conversations.length === 0 && (
              <p className="messages-empty">No conversations yet.{currentUser.role === 'student' ? ' Click + New to message a tutor.' : ''}</p>
            )}
            {conversations.map((convo) => (
              <button
                key={convo.otherId}
                type="button"
                className={`messages-convo-row${activeOther?.id === convo.otherId ? ' is-active' : ''}`}
                onClick={() => openConversation({ id: convo.otherId, name: convo.otherName })}
              >
                <span className="messages-avatar">{getInitials(convo.otherName)}</span>
                <div className="messages-convo-info">
                  <strong>{convo.otherName}</strong>
                  <span className="messages-convo-preview">{convo.latestMessage?.content?.slice(0, 40)}</span>
                </div>
                {convo.unreadCount > 0 && (
                  <span className="messages-unread-badge">{convo.unreadCount}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="messages-thread-panel">
          {activeOther ? (
            <>
              <header className="messages-thread-header">
                <span className="messages-avatar">{getInitials(activeOther.name || conversations.find((c) => c.otherId === activeOther.id)?.otherName || '?')}</span>
                <strong>{activeOther.name || conversations.find((c) => c.otherId === activeOther.id)?.otherName || 'Conversation'}</strong>
              </header>

              {error && <div className="error-banner">{error}</div>}

              <div className="messages-thread-body">
                {activeMessages.length === 0 && (
                  <p className="messages-empty">No messages yet. Send the first one!</p>
                )}
                {activeMessages.map((msg) => (
                  <div key={msg.id} className={`messages-bubble${msg.senderId === currentUser.id ? ' mine' : ''}`}>
                    <p>{msg.content}</p>
                    <span>{new Date(msg.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </div>
                ))}
                <div ref={endRef} />
              </div>

              <form className="messages-composer" onSubmit={handleSend}>
                <input
                  className="input"
                  placeholder="Type a message…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  required
                />
                <button type="submit" className="button" disabled={isSending}>
                  <Send size={16} strokeWidth={2} />
                </button>
              </form>
            </>
          ) : (
            <div className="messages-no-selection">
              <strong>Select a conversation</strong>
              <p>{currentUser.role === 'student' ? 'Message a tutor before or after booking.' : 'Reply to student enquiries here.'}</p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default MessagesPage
