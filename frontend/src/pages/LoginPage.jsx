import { Link } from 'react-router-dom'

function LoginPage() {
  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Welcome back</span>
        <h1>TutorFlow</h1>
        <p>Mobile-first tutoring management for students and tutors.</p>
      </header>

      <div className="card stack">
        <h2>Sign in</h2>
        <p>Authentication is added in the next feature slice.</p>
        <button className="button" type="button">Coming next</button>
        <Link to="/register" className="link-button">Create an account</Link>
      </div>
    </section>
  )
}

export default LoginPage