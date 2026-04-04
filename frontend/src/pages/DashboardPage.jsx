function DashboardPage({ currentUser, onLogout }) {
  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Dashboard</span>
        <h1>Your tutoring hub</h1>
        <p>Signed in as {currentUser.name}. Your role determines the tools and data shown here.</p>
      </header>

      <div className="card-grid">
        <article className="card stack">
          <div className="row-start">
            <div className="stack">
              <span className="role-pill">{currentUser.role}</span>
              <h2>{currentUser.name}</h2>
              <p>{currentUser.email}</p>
            </div>
            <button className="button-secondary" type="button" onClick={onLogout}>Log out</button>
          </div>
          <div className="badge-row">
            {(currentUser.subjects || []).map((subject) => (
              <span className="badge" key={subject}>{subject}</span>
            ))}
          </div>
          <p>{currentUser.bio || 'Add a short bio during registration to describe your learning goals or tutoring style.'}</p>
        </article>

        <article className="card stack">
          <h2>{currentUser.role === 'tutor' ? 'Tutor tools' : 'Student tools'}</h2>
          <p>
            {currentUser.role === 'tutor'
              ? 'Create sessions, manage enrolled students, and respond to messages.'
              : 'Browse tutors, book upcoming sessions, and join session chats.'}
          </p>
          <p className="meta">Next milestones attach live session, booking, and review data to this dashboard.</p>
        </article>
      </div>
    </section>
  )
}

export default DashboardPage