import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { registerUser } from '../services/auth.js'

function RegisterPage({ onRegister }) {
  const navigate = useNavigate()
  const [formValues, setFormValues] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    subjects: '',
    bio: '',
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateField = (fieldName, value) => {
    setFormValues((currentValues) => ({
      ...currentValues,
      [fieldName]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')

    try {
      const user = await registerUser(formValues)
      onRegister(user)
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
        <span className="eyebrow">Get started</span>
        <h1>Create your account</h1>
        <p>Students can book sessions, tutors can publish and manage them.</p>
      </header>

      <form className="card form-stack" onSubmit={handleSubmit}>
        <h2>Registration</h2>
        <p>Create a role-based account with subjects and profile details.</p>
        {errorMessage ? <div className="error-banner">{errorMessage}</div> : null}
        <input
          className="input"
          type="text"
          placeholder="Full name"
          value={formValues.name}
          onChange={(event) => updateField('name', event.target.value)}
          required
        />
        <input
          className="input"
          type="email"
          placeholder="Email address"
          value={formValues.email}
          onChange={(event) => updateField('email', event.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder="Password"
          value={formValues.password}
          onChange={(event) => updateField('password', event.target.value)}
          required
        />
        <select
          className="select"
          value={formValues.role}
          onChange={(event) => updateField('role', event.target.value)}
        >
          <option value="student">Student</option>
          <option value="tutor">Tutor</option>
        </select>
        <input
          className="input"
          type="text"
          placeholder="Subjects, comma separated"
          value={formValues.subjects}
          onChange={(event) => updateField('subjects', event.target.value)}
        />
        <textarea
          className="textarea"
          placeholder="Short bio"
          value={formValues.bio}
          onChange={(event) => updateField('bio', event.target.value)}
        />
        <button className="button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </button>
        <Link to="/login" className="link-button">Back to login</Link>
      </form>
    </section>
  )
}

export default RegisterPage