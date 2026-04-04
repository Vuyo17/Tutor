import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { loginUser } from '../services/auth.js'

function LoginPage({ onLogin }) {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')

    try {
      const user = await loginUser({ email, password })
      onLogin(user)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="page stack">
      <header className="page-header">
        <span className="eyebrow">Welcome back</span>
        <h1>TutorFlow</h1>
        <p>Mobile-first tutoring management for students and tutors.</p>
      </header>

      <form className="card form-stack" onSubmit={handleSubmit}>
        <h2>Sign in</h2>
        <p>Continue as a student or tutor using your registered account.</p>
        {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}
        <input
          className="input"
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <button className="button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>
        <p className="helper-text">Passwords are stored in local JSON for this demo app only.</p>
        <Link to="/register" className="link-button">Create an account</Link>
      </form>
    </section>
  )
}

export default LoginPage