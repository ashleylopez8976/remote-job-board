import { useEffect, useState } from 'react'
import ApplicationForm from './ApplicationForm.jsx'
import FollowUpTasks from './FollowUpTasks.jsx'
import ProgressSummaries from './ProgressSummaries.jsx'

export default function Tracker() {
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingApplication, setEditingApplication] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [openTasksFor, setOpenTasksFor] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadApplications() {
      try {
        const response = await fetch('/api/applications', {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Request failed (${response.status})`)
        }

        const data = await response.json()
        setApplications(data.applications)
      } catch {
        if (!controller.signal.aborted) {
          setError('Could not load applications. Try refreshing the page.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadApplications()
    return () => controller.abort()
  }, [])

  function handleSaved(savedApplication) {
    setApplications((current) => {
      const alreadyListed = current.some((item) => item.id === savedApplication.id)

      if (alreadyListed) {
        return current.map((item) =>
          item.id === savedApplication.id ? savedApplication : item
        )
      }

      return [savedApplication, ...current]
    })

    setEditingApplication(null)
  }

  async function handleDelete(application) {
    const confirmed = window.confirm(
      `Delete your application for ${application.role} at ${application.company} and any related follow-up tasks?`
    )

    if (!confirmed) return

    setDeleteError('')

    try {
      const response = await fetch(`/api/applications/${application.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Delete failed')
      }

      setApplications((current) =>
        current.filter((item) => item.id !== application.id)
      )
      setEditingApplication((current) =>
        current?.id === application.id ? null : current
      )
    } catch {
      setDeleteError('Could not delete the application. Please try again.')
    }
  }

  return (
    <section>
      <h1>Application Tracker</h1>
      <ProgressSummaries />

      {loading && <p role="status">Loading applications…</p>}
      {error && <p role="alert">{error}</p>}
      {deleteError && <p role="alert">{deleteError}</p>}

      {!loading && (
        <ApplicationForm
          key={editingApplication?.id ?? 'new'}
          application={editingApplication}
          onSaved={handleSaved}
          onCancel={() => setEditingApplication(null)}
        />
      )}

      {!loading && !error && applications.length === 0 && (
        <p>No applications yet.</p>
      )}

      {applications.length > 0 && (
        <ul>
          {applications.map((application) => (
            <li key={application.id}>
              <h2>{application.role}</h2>
              <p>{application.company}</p>
              <p><strong>Status:</strong> {application.status}</p>
              {application.applied_on && <p>Applied on {application.applied_on}</p>}
              {application.notes && <p>{application.notes}</p>}

              <button
                type="button"
                onClick={() => setEditingApplication(application)}
              >
                Edit
              </button>
              <button type="button" onClick={() => handleDelete(application)}>
                Delete
              </button>
              <button
                type="button"
                aria-expanded={openTasksFor === application.id}
                onClick={() =>
                  setOpenTasksFor((current) =>
                    current === application.id ? null : application.id
                  )
                }
              >
                {openTasksFor === application.id ? 'Hide tasks' : 'Show tasks'}
              </button>

              {openTasksFor === application.id && (
                <FollowUpTasks key={application.id} applicationId={application.id} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}