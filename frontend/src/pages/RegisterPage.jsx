import { Link } from 'react-router-dom'

function RegisterPage() {
  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Get started</span>
        <h1>Create your account</h1>
        <p>Students can book sessions, tutors can publish and manage them.</p>
      </header>

      <div className="card stack">
        <h2>Registration</h2>
        <p>Role-based signup arrives in the next commit.</p>
        <button className="button-secondary" type="button">Planned</button>
        <Link to="/login" className="link-button">Back to login</Link>
      </div>
    </section>
  )
}

export default RegisterPage