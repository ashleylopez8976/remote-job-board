import { useState } from 'react'
import { apiFetch } from './api.js'

export default function ApplicationForm({ application, onSaved, onCancel }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()

    const form = event.currentTarget
    const changes = Object.fromEntries(new FormData(form))
    const url = application ? `/api/applications/${application.id}` : '/api/applications'

    setSaving(true)
    setError('')

    try {
    const response = await apiFetch(url, {
        method: application ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      })
      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Could not save the application.')
        return
      }

      onSaved(data)
      form.reset()
    } catch {
      setError('Could not save the application. Check that Flask is running and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>{application ? 'Edit Application' : 'Add Application'}</h2>

      <label htmlFor="application-company">Company</label>
      <input
        id="application-company"
        name="company"
        defaultValue={application?.company ?? ''}
        required
        maxLength={120}
      />

      <label htmlFor="application-role">Job title</label>
      <input
        id="application-role"
        name="role"
        defaultValue={application?.role ?? ''}
        required
        maxLength={120}
      />

      <label htmlFor="application-date">Date applied</label>
      <input
        id="application-date"
        name="applied_on"
        type="date"
        defaultValue={application?.applied_on ?? ''}
      />

      <label htmlFor="application-status">Status</label>
      <select
        id="application-status"
        name="status"
        defaultValue={application?.status ?? 'Saved'}
      >
        <option>Saved</option>
        <option>Applied</option>
        <option>Interviewing</option>
        <option>Offer</option>
        <option>Closed</option>
      </select>

      <label htmlFor="application-notes">Notes</label>
      <textarea
        id="application-notes"
        name="notes"
        rows={3}
        defaultValue={application?.notes ?? ''}
      />

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={saving}>
        {saving ? 'Saving…' : application ? 'Save changes' : 'Add application'}
      </button>
      {application && (
        <button type="button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      )}
    </form>
  )
}