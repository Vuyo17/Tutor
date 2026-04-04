function SessionDetailsPage({ currentUser }) {
  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Details</span>
        <h1>Session details</h1>
        <p>{currentUser.role === 'tutor' ? 'Tutor controls and attendee info will appear here.' : 'Booking details and tutor information will appear here.'}</p>
      </header>

      <div className="card">
        <p>This screen is wired and ready for live session data.</p>
      </div>
    </section>
  )
}

export default SessionDetailsPage