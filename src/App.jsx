import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useParams } from 'react-router-dom'
import TrackerAuth from './TrackerAuth.jsx'

function getShortDescription(description) {
  const template = document.createElement('template')
  template.innerHTML = (description ?? '').replace(/<[^>]+>/g, ' ')

  const plainText = template.content.textContent.replace(/\s+/g, ' ').trim()

  if (!plainText) return 'No description provided.'
  if (plainText.length <= 180) return plainText

  const preview = plainText.slice(0, 180)
  const lastSpace = preview.lastIndexOf(' ')

  return `${lastSpace > 0 ? preview.slice(0, lastSpace) : preview}…`
}

function JobDetails({ jobs, savedJobs, loading, error, toggleSavedJob }) {
  const { id } = useParams()
  const job =
    jobs.find((job) => String(job.id) === id) ??
    savedJobs.find((job) => String(job.id) === id)

  if (!job) {
    return (
      <section>
        <h1>Job Details</h1>
        {loading ? (
          <p role="status">Loading job details…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          <p>This job is no longer in the current listings.</p>
        )}
        <Link to="/">Back to Browse Jobs</Link>
      </section>
    )
  }

  const isSaved = savedJobs.some((savedJob) => savedJob.id === job.id)

  return (
    <section>
      <Link to="/">Back to Browse Jobs</Link>
      <h1>{job.title}</h1>
      <p>{job.company_name}</p>
      <p>
        <strong>Pay:</strong> {job.salary?.trim() || 'No pay info provided'}
      </p>
      <p>
        <strong>Location:</strong>{' '}
        {job.candidate_required_location || 'No location info provided'}
      </p>
      <p>{getShortDescription(job.description)}</p>
      <p><a href={job.url}>Read the full listing on Remotive</a></p>
      <button type="button" onClick={() => toggleSavedJob(job)}>
        {isSaved ? 'Remove from shortlist' : 'Save job'}
      </button>
    </section>
  )
}

export default function App() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [savedJobs, setSavedJobs] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('remote-job-shortlist'))
      return Array.isArray(stored) ? stored : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    const controller = new AbortController()

    async function loadJobs() {
      try {
        const response = await fetch(
          'https://remotive.com/api/remote-jobs?limit=10',
          { signal: controller.signal }
        )

        if (!response.ok) {
          throw new Error(`Request failed (${response.status})`)
        }

        const data = await response.json()
        setJobs(data.jobs)
      } catch (error) {
        if (controller.signal.aborted) return

        console.error(error)
        setError('Could not load jobs. Try refreshing the page.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadJobs()

    return () => controller.abort()
  }, [])

  useEffect(() => {
    localStorage.setItem('remote-job-shortlist', JSON.stringify(savedJobs))
  }, [savedJobs])

  function toggleSavedJob(job) {
    setSavedJobs((currentJobs) => {
      const alreadySaved = currentJobs.some((savedJob) => savedJob.id === job.id)

      if (alreadySaved) {
        return currentJobs.filter((savedJob) => savedJob.id !== job.id)
      }

      return [...currentJobs, job]
    })
  }

  const query = searchTerm.trim().toLowerCase()
  const filteredJobs = jobs.filter(
    (job) =>
      job.title.toLowerCase().includes(query) ||
      job.company_name.toLowerCase().includes(query)
  )

  return (
    <BrowserRouter>
      <main>
        <nav aria-label="Main navigation">
          <Link to="/">Browse Jobs</Link>
          {' | '}
          <Link to="/shortlist">Shortlist ({savedJobs.length})</Link>
          {' | '}
          <Link to="/tracker">My Tracker / Login</Link>
        </nav>

        <Routes>
          <Route
            path="/"
            element={
              <>
                <header className="brand-header">
                <h1 className="brand-title">Remote IQ</h1>
                <h2 className="brand-subtitle">Remote Job Board</h2>
                <p className="brand-tagline">Search smarter. Work anywhere.</p>
                </header>
                <p>Browse work-from-home job listings from Remotive.</p>

                <label htmlFor="job-search">Search by job title or company</label>
                <input
                  id="job-search"
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Try developer"
                />

                {loading && <p role="status">Loading jobs…</p>}
                {error && <p role="alert">{error}</p>}

                {!loading && !error && filteredJobs.length === 0 && (
                  <p>No jobs found.</p>
                )}

                {filteredJobs.length > 0 && (
                  <ul>
                    {filteredJobs.map((job) => (
                      <li key={job.id}>
                        <h2>
                          <Link to={`/jobs/${job.id}`}>{job.title}</Link>
                        </h2>
                        <p>{job.company_name}</p>
                        <p>
                          <strong>Pay:</strong>{' '}
                          {job.salary?.trim() || 'No pay info provided'}
                        </p>
                        <p>{getShortDescription(job.description)}</p>
                        <button type="button" onClick={() => toggleSavedJob(job)}>
                          {savedJobs.some((savedJob) => savedJob.id === job.id)
                            ? 'Remove from shortlist'
                            : 'Save job'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="end-results">End of search results</p>
              </>
            }
          />

          <Route
            path="/shortlist"
            element={
              <section>
                <h1>Shortlist ({savedJobs.length})</h1>

                {savedJobs.length === 0 ? (
                  <p>No saved jobs yet.</p>
                ) : (
                  <ul>
                    {savedJobs.map((job) => (
                      <li key={job.id}>
                        <Link to={`/jobs/${job.id}`}>{job.title}</Link> — {job.company_name}{' '}
                        <button type="button" onClick={() => toggleSavedJob(job)}>
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            }
          />
<Route
  path="/jobs/:id"
  element={
    <JobDetails
      jobs={jobs}
      savedJobs={savedJobs}
      loading={loading}
      error={error}
      toggleSavedJob={toggleSavedJob}
    />
  }
/>
        <Route path="/tracker" element={<TrackerAuth />} />
        </Routes>
      </main>
    </BrowserRouter>
  )
}