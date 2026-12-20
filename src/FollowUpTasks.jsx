import { useEffect, useState } from 'react'
import { apiFetch } from './api.js'

export default function FollowUpTasks({ applicationId }) {
  const url = `/api/applications/${applicationId}/tasks`
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [editingTask, setEditingTask] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadTasks() {
      try {
        const response = await apiFetch(url, { signal: controller.signal })

        if (!response.ok) {
          throw new Error('Could not load tasks.')
        }

        const data = await response.json()
        setTasks(data.tasks)
      } catch {
        if (!controller.signal.aborted) {
          setLoadError('Could not load follow-up tasks.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadTasks()
    return () => controller.abort()
  }, [url])

  async function sendTaskRequest(method, taskId, fields) {
    setSaving(true)
    setActionError('')

    try {
      const requestUrl = taskId == null ? url : `${url}/${taskId}`
      const options = { method }

      if (fields) {
        options.headers = { 'Content-Type': 'application/json' }
        options.body = JSON.stringify(fields)
      }

      const response = await apiFetch(requestUrl, options)

      if (response.status === 204) {
        setTasks((current) => current.filter((task) => task.id !== taskId))
        setEditingTask((current) => current?.id === taskId ? null : current)
        return true
      }

      const data = await response.json()
      if (!response.ok) {
        setActionError(data.error || 'Could not update the task.')
        return false
      }

      setTasks((current) =>
        method === 'POST'
          ? [...current, data]
          : current.map((task) => task.id === data.id ? data : task)
      )
      return true
    } catch {
      setActionError('Could not reach the tracker API. Please try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    const saved = await sendTaskRequest(
      editingTask ? 'PATCH' : 'POST',
      editingTask?.id,
      fields
    )

    if (saved) {
      form.reset()
      setEditingTask(null)
    }
  }

  function handleDelete(task) {
    if (window.confirm(`Delete the task "${task.description}"?`)) {
      sendTaskRequest('DELETE', task.id)
    }
  }

  return (
    <section aria-label="Follow-up tasks">
      <h3>Follow-up Tasks</h3>

      {loading && <p role="status">Loading tasks…</p>}
      {loadError && <p role="alert">{loadError}</p>}
      {actionError && <p role="alert">{actionError}</p>}
      {!loading && !loadError && tasks.length === 0 && <p>No tasks yet.</p>}

      {tasks.length > 0 && (
        <ul>
          {tasks.map((task) => (
            <li key={task.id}>
              <strong>{task.description}</strong>
              <p>Due {task.due_date} · {task.completed ? 'Complete' : 'Open'}</p>

              <button
                type="button"
                disabled={saving}
                onClick={() => setEditingTask(task)}
              >
                Edit task
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => sendTaskRequest('PATCH', task.id, {
                  completed: !task.completed,
                })}
              >
                {task.completed ? 'Reopen' : 'Mark complete'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDelete(task)}
              >
                Delete task
              </button>
            </li>
          ))}
        </ul>
      )}

      {!loading && !loadError && (
        <form key={editingTask?.id ?? 'new'} onSubmit={handleSubmit}>
          <h4>{editingTask ? 'Edit Follow-up Task' : 'Add Follow-up Task'}</h4>

          <label htmlFor={`task-description-${applicationId}`}>Task description</label>
          <input
            id={`task-description-${applicationId}`}
            name="description"
            defaultValue={editingTask?.description ?? ''}
            required
            maxLength={250}
          />

          <label htmlFor={`task-date-${applicationId}`}>Due date</label>
          <input
            id={`task-date-${applicationId}`}
            name="due_date"
            type="date"
            defaultValue={editingTask?.due_date ?? ''}
            required
          />

          <button type="submit" disabled={saving}>
            {editingTask ? 'Save task changes' : 'Add task'}
          </button>
          {editingTask && (
            <button type="button" disabled={saving} onClick={() => setEditingTask(null)}>
              Cancel
            </button>
          )}
        </form>
      )}
    </section>
  )
}