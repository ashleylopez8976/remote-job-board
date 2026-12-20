import { useEffect, useState } from 'react'
import { apiFetch } from './api.js'

const PAGE_SIZE = 1

export default function ProgressSummaries() {
  const [summaries, setSummaries] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadSummaries() {
      try {
        const response = await apiFetch(
          `/api/summaries?page=${page}&per_page=${PAGE_SIZE}`,
          { signal: controller.signal }
        )

        if (!response.ok) {
          throw new Error('Could not load summaries.')
        }

        const data = await response.json()

        setSummaries(data.summaries)
        setPagination(data.pagination)
      } catch {
        if (!controller.signal.aborted) {
          setError('Could not load saved summaries.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadSummaries()
    return () => controller.abort()
  }, [page, refreshCount])

  function refreshSummaries(nextPage = page) {
    setLoading(true)
    setError('')
    setPage(nextPage)
    setRefreshCount((current) => current + 1)
  }

  async function generateSummary() {
    setSaving(true)
    setError('')

    try {
      const response = await apiFetch('/api/summaries', {
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error('Could not generate summary.')
      }

      refreshSummaries(1)
    } catch {
      setError('Could not generate a summary. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <h2>Progress Summaries</h2>

      <button
        type="button"
        onClick={generateSummary}
        disabled={loading || saving}
      >
        {saving ? 'Generating...' : 'Generate Summary'}
      </button>

      {loading && <p>Loading saved summaries...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && summaries.length === 0 && (
        <p>No saved summaries yet.</p>
      )}

      {!loading && summaries.map(({ id, created_at, report }) => (
        <details key={id}>
          <summary>
            {new Date(created_at).toLocaleString()}
            {' — '}
            {report.total_applications} applications
          </summary>

          <h3>Applications by status</h3>

          {Object.entries(report.status_counts).map(([status, count]) => (
            <p key={status}>{status}: {count}</p>
          ))}

          <h3>Overdue follow-ups</h3>

          {report.overdue_tasks.length === 0 ? (
            <p>No overdue tasks.</p>
          ) : (
            <ul>
              {report.overdue_tasks.map((task) => (
                <li key={task.id}>
                  {task.description} — {task.company}, {task.role}
                  (due {task.due_date})
                </li>
              ))}
            </ul>
          )}
        </details>
      ))}

      {pagination && !error && (
        <section>
          <p>
            Page {pagination.page} of{' '}
            {Math.max(1, pagination.total_pages)}
            {' — '}
            {pagination.total} total summaries
          </p>

          <button
            type="button"
            disabled={loading || saving || !pagination.has_prev}
            onClick={() => refreshSummaries(page - 1)}
          >
            Previous
          </button>

          <button
            type="button"
            disabled={loading || saving || !pagination.has_next}
            onClick={() => refreshSummaries(page + 1)}
          >
            Next
          </button>
        </section>
      )}
    </section>
  )
}