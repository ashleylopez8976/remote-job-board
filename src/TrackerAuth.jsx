import { useEffect, useState } from 'react'
import Tracker from './Tracker.jsx'
import { apiFetch } from './api.js'

export default function TrackerAuth() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [signup, setSignup] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function checkSession() {
      try {
        const response = await apiFetch('/api/auth/me', {
          signal: controller.signal,
        })

        if (response.status === 401) return

        if (!response.ok) {
          throw new Error('Could not check session.')
        }

        setUser(await response.json())
      } catch {
        if (!controller.signal.aborted) {
          setLoadError('Could not connect. Please refresh the page.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    checkSession()
    return () => controller.abort()
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()

    const credentials = Object.fromEntries(
      new FormData(event.currentTarget)
    )

    setBusy(true)
    setError('')

    try {
      const response = await apiFetch(
        signup ? '/api/auth/signup' : '/api/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(credentials),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Authentication failed.')
        return
      }

      setUser(data)
    } catch {
      setError('Could not connect to the server.')
    } finally {
      setBusy(false)
    }
  }

  async function handleLogout() {
    setBusy(true)
    setError('')

    try {
      const response = await apiFetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })

      if (!response.ok) {
        throw new Error('Logout failed.')
      }

      setUser(null)
      setSignup(false)
    } catch {
      setError('Could not log out. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <p role="status">Checking session...</p>
  }

  if (loadError) {
    return <p role="alert">{loadError}</p>
  }

  if (user) {
    return (
      <>
        <p>Signed in as {user.email}</p>
        {error && <p role="alert">{error}</p>}

        <button
          type="button"
          onClick={handleLogout}
          disabled={busy}
        >
          Log out
        </button>

        <Tracker />
      </>
    )
  }

  return (
    <section>
      <h1>{signup ? 'Create Account' : 'Login'}</h1>

      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          minLength={signup ? 12 : undefined}
          maxLength={128}
          autoComplete={signup ? 'new-password' : 'current-password'}
          required
        />

        {error && <p role="alert">{error}</p>}

        <button type="submit" disabled={busy}>
          {signup ? 'Sign up' : 'Log in'}
        </button>
      </form>

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setSignup(!signup)
          setError('')
        }}
      >
        {signup ? 'Already have an account? Log in' : 'Create an account'}
      </button>
    </section>
  )
}