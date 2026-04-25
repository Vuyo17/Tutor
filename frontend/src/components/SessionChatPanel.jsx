import { useEffect, useRef, useState } from 'react'
import { SendHorizontal } from 'lucide-react'

import useLocalStorage from '../hooks/useLocalStorage.js'
import { getMessages, sendMessage } from '../services/messages.js'
import { connectSocket, getSocket } from '../services/socket.js'

function SessionChatPanel({ currentUser, minimal = false, sessionId }) {
  const [messages, setMessages] = useState([])
  const [messageText, setMessageText] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [typingUser, setTypingUser] = useState(null)
  const [lastSeenAt, setLastSeenAt] = useLocalStorage(`tutorflow-last-seen-${currentUser.id}-${sessionId}`, null)
  const messageEndRef = useRef(null)
  const typingTimerRef = useRef(null)

  // Initial load + socket subscriptions
  useEffect(() => {
    const loadMessages = async () => {
      try {
        const result = await getMessages(sessionId, currentUser.id)
        setMessages(result)
      } catch (error) {
        setErrorMessage(error.message)
      }
    }

    loadMessages()

    const socket = connectSocket()

    const handleNewMessage = (data) => {
      if (data.sessionId !== sessionId) {
        return
      }

      const incoming = data.message
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) {
          return prev
        }

        return [...prev, incoming]
      })

      if (incoming.senderId !== currentUser.id) {
        setLastSeenAt(incoming.createdAt)
      }
    }

    const handleTyping = (data) => {
      setTypingUser(data.isTyping ? data.userName : null)

      if (data.isTyping) {
        if (typingTimerRef.current) {
          clearTimeout(typingTimerRef.current)
        }

        typingTimerRef.current = setTimeout(() => setTypingUser(null), 3000)
      }
    }

    socket.on('new_message', handleNewMessage)
    socket.on('typing_update', handleTyping)

    return () => {
      socket.off('new_message', handleNewMessage)
      socket.off('typing_update', handleTyping)

      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current)
      }
    }
  }, [currentUser.id, sessionId, setLastSeenAt])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  const handleInputChange = (event) => {
    setMessageText(event.target.value)

    const socket = getSocket()
    if (socket?.connected) {
      socket.emit('typing_start', { sessionId, userName: currentUser.name })

      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current)
      }

      typingTimerRef.current = setTimeout(() => {
        socket.emit('typing_stop', { sessionId, userName: currentUser.name })
      }, 2000)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSending(true)
    setErrorMessage('')

    const socket = getSocket()
    if (socket?.connected) {
      socket.emit('typing_stop', { sessionId, userName: currentUser.name })
    }

    try {
      const message = await sendMessage({
        sessionId,
        senderId: currentUser.id,
        content: messageText,
      })

      setMessageText('')
      // Optimistically add own message (socket broadcast won't include_self)
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) {
          return prev
        }

        return [...prev, message]
      })
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className={`stack session-chat-panel ${minimal ? 'session-chat-panel--minimal' : ''}`}>
      {minimal ? (
        <div className="session-chat-panel__header session-chat-panel__header--minimal">
          <div className="session-chat-panel__titleblock session-chat-panel__titleblock--minimal">
            <h3>Conversation</h3>
          </div>
          <div className="session-chat-panel__status session-chat-panel__status--minimal">
            <span className="session-chat-badge">{messages.length}</span>
          </div>
        </div>
      ) : (
        <div className="session-chat-panel__header">
          <div className="session-chat-panel__titleblock">
            <span className="eyebrow">Messaging</span>
            <h3>Session conversation</h3>
            <p>Keep questions, clarifications, and quick handoffs inside the workspace.</p>
          </div>
          <div className="session-chat-panel__status">
            <span className="session-chat-badge">{messages.length} messages</span>
            <span className="session-chat-badge">{isSending ? 'Sending' : 'Live'}</span>
          </div>
        </div>
      )}

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}

      <div className="session-chat-stream live-chat-thread">
        {messages.length === 0 ? (
          <div className="session-chat-empty">
            <strong>No messages yet</strong>
            <p>Start the conversation with a question, instruction, or quick checkpoint.</p>
          </div>
        ) : null}
        {messages.map((message) => (
          <article className={`session-chat-message ${message.senderId === currentUser.id ? 'mine' : ''}`} key={message.id}>
            <div className="session-chat-message__meta">
              <strong>{message.senderName}</strong>
              <span>{new Date(message.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>
            <p>{message.content}</p>
          </article>
        ))}
        {typingUser ? (
          <div className="session-chat-typing">
            <span className="typing-dots"><span /><span /><span /></span>
            <span>{typingUser} is typing…</span>
          </div>
        ) : null}
        <div ref={messageEndRef} />
      </div>

      <form className={`session-chat-composer ${minimal ? 'session-chat-composer--minimal' : ''}`} onSubmit={handleSubmit}>
        <label className="session-chat-composer__field">
          {minimal ? null : <span className="eyebrow">Reply</span>}
          <textarea
            className="textarea session-chat-composer__textarea"
            placeholder="Type your message"
            value={messageText}
            onChange={handleInputChange}
            required
          />
        </label>
        <div className={`session-chat-composer__actions ${minimal ? 'session-chat-composer__actions--minimal' : ''}`}>
          {minimal ? null : <p className="helper-text">Messages sync automatically for everyone in the room.</p>}
          <button className="button" type="submit" disabled={isSending}>
            {minimal ? <SendHorizontal size={16} strokeWidth={2} /> : null}
            {isSending ? 'Sending...' : minimal ? 'Send' : 'Send message'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default SessionChatPanel