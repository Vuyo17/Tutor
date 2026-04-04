import { useEffect, useState } from 'react'

import useLocalStorage from '../hooks/useLocalStorage.js'
import { getMessages, sendMessage } from '../services/messages.js'

function SessionChatPanel({ currentUser, sessionId }) {
  const [messages, setMessages] = useState([])
  const [messageText, setMessageText] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [lastSeenAt, setLastSeenAt] = useLocalStorage(`tutorflow-last-seen-${currentUser.id}-${sessionId}`, null)

  useEffect(() => {
    let intervalId

    const loadMessages = async () => {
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
      }
    }

    loadMessages()
    intervalId = window.setInterval(loadMessages, 2000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [currentUser.id, lastSeenAt, sessionId, setLastSeenAt])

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
    <div className="stack session-chat-panel">
      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}
      {successMessage ? <div className="success-banner">{successMessage}</div> : null}

      <div className="chat-thread live-chat-thread">
        {messages.length === 0 ? <p className="meta">No messages yet for this session.</p> : null}
        {messages.map((message) => (
          <article className={`chat-bubble ${message.senderId === currentUser.id ? 'mine' : ''}`} key={message.id}>
            <strong>{message.senderName}</strong>
            <p>{message.content}</p>
            <p className="meta">{new Date(message.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
          </article>
        ))}
      </div>

      <form className="form-stack" onSubmit={handleSubmit}>
        <textarea
          className="textarea"
          placeholder="Type your message"
          value={messageText}
          onChange={(event) => setMessageText(event.target.value)}
          required
        />
        <button className="button" type="submit" disabled={isSending}>
          {isSending ? 'Sending...' : 'Send message'}
        </button>
      </form>
    </div>
  )
}

export default SessionChatPanel