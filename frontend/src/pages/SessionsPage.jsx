function SessionsPage({ currentUser }) {
  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Sessions</span>
        <h1>Upcoming learning</h1>
        <p>
          {currentUser.role === 'tutor'
            ? 'This is where you will create and manage tutoring sessions.'
            : 'This is where you will browse, filter, and book tutoring sessions.'}
        </p>
      </header>

      <div className="card stack">
        <h2>Session marketplace</h2>
        <p>Creation, editing, booking, and search land in the next milestones.</p>
      </div>
    </section>
  )
}

export default SessionsPage