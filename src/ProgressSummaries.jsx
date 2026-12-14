import { useEffect, useState } from 'react'

export default function ProgressSummaries() {
  const [summaries, setSummaries] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadSummaries() {
      try {
        const response = await fetch('/api/summaries', {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Could not load summaries.')

        const data = await response.json()
        setSummaries(data.summaries)
      } catch {
        if (!controller.signal.aborted) {
          setError('Could not load saved summaries. Try refreshing the page.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadSummaries()
    return () => controller.abort()
  }, [])

  async function generateSummary() {
    setSaving(true)
    setError('')

    try {
      const response = await fetch('/api/summaries', { method: 'POST' })
      if (!response.ok) throw new Error('Could not generate summary.')

      const summary = await response.json()
      setSummaries((current) => [summary, ...current])
    } catch {
      setError('Could not generate a summary. Check that Flask is running and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <h2>Progress Summaries</h2>
      <button type="button" onClick={generateSummary} disabled={loading || saving}>
        {saving ? 'Generating…' : 'Generate Summary'}
      </button>

      {loading && <p role="status">Loading saved summaries…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && summaries.length === 0 && <p>No saved summaries yet.</p>}

      {summaries.map(({ id, created_at, report }) => (
        <details key={id}>
          <summary>
            {new Date(created_at).toLocaleString()} · {report.total_applications} applications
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
                  {task.description} — {task.company}, {task.role} (due {task.due_date})
                </li>
              ))}
            </ul>
          )}
        </details>
      ))}
    </section>
  )
}