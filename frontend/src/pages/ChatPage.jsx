function ChatPage({ currentUser }) {
  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Messages</span>
        <h1>Session chat</h1>
        <p>{currentUser.role === 'tutor' ? 'You will reply to booked students here.' : 'You will message your tutor here after booking.'}</p>
      </header>

      <div className="card">
        <p>Chat scaffolding is ready.</p>
      </div>
    </section>
  )
}

export default ChatPage