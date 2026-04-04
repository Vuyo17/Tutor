function DashboardPage() {
  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Dashboard</span>
        <h1>Your tutoring hub</h1>
        <p>Dashboards for tutors and students will appear once auth and data flows are in place.</p>
      </header>

      <div className="card-grid">
        <article className="card stack">
          <div className="badge-row">
            <span className="badge">Tutor</span>
            <span className="badge">Student</span>
          </div>
          <h2>Role-aware overview</h2>
          <p>Track sessions, bookings, messages, and review activity from one place.</p>
        </article>
      </div>
    </section>
  )
}

export default DashboardPage