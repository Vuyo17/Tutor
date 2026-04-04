import { useParams } from 'react-router-dom'

import SessionChatPanel from '../components/SessionChatPanel.jsx'

function ChatPage({ currentUser }) {
  const { sessionId } = useParams()

  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Messages</span>
        <h1>Session chat</h1>
        <p>{currentUser.role === 'tutor' ? 'You will reply to booked students here.' : 'You will message your tutor here after booking.'}</p>
      </header>

      <div className="card stack">
        <SessionChatPanel currentUser={currentUser} sessionId={sessionId} />
      </div>
    </section>
  )
}

export default ChatPage