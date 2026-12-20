import { useEffect, useState } from 'react'
import { apiFetch } from './api.js'
import ApplicationForm from './ApplicationForm.jsx'
import FollowUpTasks from './FollowUpTasks.jsx'
import ProgressSummaries from './ProgressSummaries.jsx'

const PAGE_SIZE = 5

export default function Tracker() {
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingApplication, setEditingApplication] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [openTasksFor, setOpenTasksFor] = useState(null)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadApplications() {
      try {
        const response = await apiFetch(
          `/api/applications?page=${page}&per_page=${PAGE_SIZE}`,
          { signal: controller.signal }
        )

        if (!response.ok) {
          throw new Error('Could not load applications.')
        }

        const data = await response.json()

        setApplications(data.applications)
        setPagination(data.pagination)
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
  }, [page, refreshCount])

  function refreshApplications(nextPage = page) {
    setLoading(true)
    setError('')
    setPage(nextPage)
    setRefreshCount((current) => current + 1)
  }

  function handleSaved() {
    refreshApplications(editingApplication ? page : 1)
    setEditingApplication(null)
  }

  async function handleDelete(application) {
    const confirmed = window.confirm(
      `Delete your application for ${application.role} at ${application.company} and any related follow-up tasks?`
    )

    if (!confirmed) return

    setDeleteError('')

    try {
      const response = await apiFetch(
        `/api/applications/${application.id}`,
        { method: 'DELETE' }
      )

      if (!response.ok) {
        throw new Error('Delete failed.')
      }

      setEditingApplication(null)

      if (applications.length === 1 && page > 1) {
        refreshApplications(page - 1)
      } else {
        refreshApplications()
      }
    } catch {
      setDeleteError('Could not delete the application. Please try again.')
    }
  }

  return (
    <section>
      <h1>Application Tracker</h1>

      <ProgressSummaries />

      {loading && <p>Loading applications...</p>}
      {error && <p role="alert">{error}</p>}
      {deleteError && <p role="alert">{deleteError}</p>}

      <ApplicationForm
        key={editingApplication?.id ?? 'new'}
        application={editingApplication}
        onSaved={handleSaved}
        onCancel={() => setEditingApplication(null)}
      />

      {!loading && !error && applications.length === 0 && (
        <p>No applications yet.</p>
      )}

      {!loading && !error && applications.length > 0 && (
        <ul>
          {applications.map((application) => (
            <li key={application.id}>
              <h2>{application.role}</h2>
              <p>{application.company}</p>
              <p><strong>Status:</strong> {application.status}</p>

              {application.applied_on && (
                <p>Applied on {application.applied_on}</p>
              )}

              {application.notes && <p>{application.notes}</p>}

              <button
                type="button"
                onClick={() => setEditingApplication(application)}
              >
                Edit
              </button>

              <button
                type="button"
                onClick={() => handleDelete(application)}
              >
                Delete
              </button>

              <button
                type="button"
                onClick={() =>
                  setOpenTasksFor((current) =>
                    current === application.id ? null : application.id
                  )
                }
              >
                {openTasksFor === application.id
                  ? 'Hide tasks'
                  : 'Show tasks'}
              </button>

              {openTasksFor === application.id && (
                <FollowUpTasks applicationId={application.id} />
              )}
            </li>
          ))}
        </ul>
      )}

      {pagination && !error && (
        <section>
          <p>
            Page {pagination.page} of {Math.max(1, pagination.total_pages)}
            {' — '}
            {pagination.total} total applications
          </p>

          <button
            type="button"
            disabled={loading || !pagination.has_prev}
            onClick={() => refreshApplications(page - 1)}
          >
            Previous
          </button>

          <button
            type="button"
            disabled={loading || !pagination.has_next}
            onClick={() => refreshApplications(page + 1)}
          >
            Next
          </button>
        </section>
      )}
    </section>
  )
}