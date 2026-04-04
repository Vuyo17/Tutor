import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

import useLocalStorage from '../hooks/useLocalStorage.js'
import { getMessages, sendMessage } from '../services/messages.js'

function ChatPage({ currentUser }) {
  const { sessionId } = useParams()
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
          setSuccessMessage('Message received.')
          setLastSeenAt(newestIncoming.createdAt)
        }

        setMessages(result)
      } catch (error) {
        setErrorMessage(error.message)
      }
    }

    loadMessages()
    intervalId = window.setInterval(loadMessages, 5000)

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
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Messages</span>
        <h1>Session chat</h1>
        <p>{currentUser.role === 'tutor' ? 'You will reply to booked students here.' : 'You will message your tutor here after booking.'}</p>
      </header>

      {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}
      {successMessage ? <div className="success-banner">{successMessage}</div> : null}

      <div className="card stack">
        <div className="chat-thread">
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
    </section>
  )
}

export default ChatPage