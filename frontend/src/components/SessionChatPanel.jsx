import { useEffect, useRef, useState } from 'react'
import { SendHorizontal } from 'lucide-react'

import useLocalStorage from '../hooks/useLocalStorage.js'
import { getMessages, sendMessage } from '../services/messages.js'

function SessionChatPanel({ currentUser, minimal = false, sessionId }) {
  const MESSAGE_POLL_INTERVAL_MS = 4000
  const [messages, setMessages] = useState([])
  const [messageText, setMessageText] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [lastSeenAt, setLastSeenAt] = useLocalStorage(`tutorflow-last-seen-${currentUser.id}-${sessionId}`, null)
  const messageEndRef = useRef(null)
  const isLoadingMessagesRef = useRef(false)

  useEffect(() => {
    let intervalId

    const loadMessages = async () => {
      if (isLoadingMessagesRef.current || document.visibilityState !== 'visible') {
        return
      }

      isLoadingMessagesRef.current = true

      try {
        const result = await getMessages(sessionId, currentUser.id)
        const newestIncoming = [...result].reverse().find((message) => message.senderId !== currentUser.id)

        if (newestIncoming && (!lastSeenAt || newestIncoming.createdAt > lastSeenAt)) {
          setSuccessMessage('New message received.')
          setLastSeenAt(newestIncoming.createdAt)
        }

        setMessages(result)
      } catch (error) {
        setErrorMessage(error.message)
      } finally {
        isLoadingMessagesRef.current = false
      }
    }

    loadMessages()
    intervalId = window.setInterval(loadMessages, MESSAGE_POLL_INTERVAL_MS)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [currentUser.id, lastSeenAt, sessionId, setLastSeenAt])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSending(true)
    setErrorMessage('')

    try {
      await sendMessage({
        sessionId,
        senderId: currentUser.id,
        content: messageText,
      })

      setMessageText('')
      setSuccessMessage('Message sent.')
      const result = await getMessages(sessionId, currentUser.id)
      setMessages(result)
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
            <span className="session-chat-badge">{isSending ? 'Sending' : 'Live sync'}</span>
          </div>
        </div>
      )}

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}
      {minimal ? null : successMessage ? <div className="success-banner">{successMessage}</div> : null}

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
        <div ref={messageEndRef} />
      </div>

      <form className={`session-chat-composer ${minimal ? 'session-chat-composer--minimal' : ''}`} onSubmit={handleSubmit}>
        <label className="session-chat-composer__field">
          {minimal ? null : <span className="eyebrow">Reply</span>}
          <textarea
            className="textarea session-chat-composer__textarea"
            placeholder="Type your message"
            value={messageText}
            onChange={(event) => setMessageText(event.target.value)}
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