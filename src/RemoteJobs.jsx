import { useState } from 'react'
import { Link } from 'react-router-dom'
import './RemoteJobs.css'
import './jobSources.css'

const paths = {
  search: 'M16 16l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  save: 'M5 3h14v18l-7-5-7 5z',
  saved: 'M4 12l5 5L20 6',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  list: 'M3 5h18M3 12h18M3 19h18',
}

function Icon({ name }) {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24"
      fill={name === 'grid' ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}

function posted(date) {
  const days = Math.floor((Date.now() - Date.parse(date)) / 86400000)
  if (!Number.isFinite(days) || days < 0) return ''
  if (days === 0) return 'Today'
  if (days === 1) return '1 day ago'
  return days + ' days ago'
}

function jobType(job) {
  return (job.job_type || '').replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase())
}

function options(jobs, field) {
  return [...new Set(jobs.map(field).filter(Boolean))].sort((a, b) => a.localeCompare(b))
}

function locationOf(job) {
  return (job.candidate_required_location || job.location || '').trim()
}

export default function RemoteJobs({
  jobs = [], savedJobs = [], toggleSavedJob, loading, error,
  jobPath = job => '/jobs/' + job.id,
}) {
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState('')
  const [type, setType] = useState('')
  const [source, setSource] = useState('')
  const [layout, setLayout] = useState('grid')
  const [limit, setLimit] = useState(24)
  const [searched, setSearched] = useState(false)

  const term = query.trim().toLowerCase()
  const results = jobs.filter(job =>
    (!source || job.source === source) &&
    [job.title, job.company_name || job.company].some(value =>
      (value || '').toLowerCase().includes(term)
    ) && (!location || locationOf(job) === location) && (!type || jobType(job) === type)
  )
  const savedIds = new Set(savedJobs.map(job => job.id))

  function resetFilters() {
    setQuery('')
    setLocation('')
    setType('')
    setSource('')
    setLimit(24)
    setSearched(false)
  }

  function updateFilters() {
    setLimit(24)
    setSearched(false)
  }

  return (
    <div className="iq-board">
      <header className="iq-banner">
        <h1>Remote IQ</h1>
        <p>Remote Job Board</p>
        <em>Search smarter. Work anywhere.</em>
      </header>

      <div className="iq-content">
        <form className="iq-search" role="search" onChange={updateFilters}
          onSubmit={event => {
            event.preventDefault()
            setSearched(true)
            document.getElementById('iq-results').focus()
          }}>
          <div>
            <Icon name="search" />
            <input type="search" aria-label="Job title or company" placeholder="Job title or company"
              value={query} onChange={event => setQuery(event.target.value)} />
          </div>
          <div>
            <Icon name="pin" />
            <select aria-label="Location" value={location} onChange={event => setLocation(event.target.value)}>
              <option value="">All locations</option>
              {options(jobs, locationOf).map(value => <option key={value}>{value}</option>)}
            </select>
          </div>
          <div>
            <select aria-label="Job type" value={type} onChange={event => setType(event.target.value)}>
              <option value="">Job type</option>
              {options(jobs, jobType).map(value => <option key={value}>{value}</option>)}
            </select>
          </div>
          <button type="submit">Search</button>
        </form>

        <div className="iq-sources" role="group" aria-label="Filter by source">
          {['', 'Remotive', 'Jobicy'].map(name => (
            <button type="button" key={name || 'all'} aria-pressed={source === name}
              onClick={() => { setSource(name); updateFilters() }}>
              {name || 'All sources'}
            </button>
          ))}
        </div>

        <div className="iq-toolbar">
          <h2 id="iq-results" tabIndex={-1}>
            {searched || term || location || type || source ? 'Search Results (' + results.length + ')' : 'Latest Remote Jobs'}
          </h2>
          <div role="group" aria-label="Job layout">
            {['grid', 'list'].map(mode => (
              <button key={mode} type="button" aria-label={mode === 'grid' ? 'Grid view' : 'List view'}
                aria-pressed={layout === mode} onClick={() => setLayout(mode)}>
                <Icon name={mode} />
              </button>
            ))}
          </div>
        </div>

        {(term || location || type || source || searched) && (
          <button type="button" className="iq-clear" onClick={resetFilters}>Clear filters</button>
        )}
        {loading ? <p role="status">Loading jobs…</p> : error ? (
          <p role="alert">{typeof error === 'string' ? error : 'Unable to load jobs. Please try again.'}</p>
        ) : results.length === 0 ? (
          <p role="status">No matching jobs. Try a different title or location.</p>
        ) : (
          <>
            <div className={'iq-cards iq-' + layout}>
              {results.slice(0, limit).map(job => {
                const saved = savedIds.has(job.id)
                const age = posted(job.publication_date)
                return (
                  <article className="iq-job" key={job.id}>
                    <div className="iq-name">
                      <h3><Link to={jobPath(job)}>{job.title}</Link></h3>
                      <span>{job.company_name || job.company}</span>
                      <div className="iq-source">
                        Source: <a href={job.url} target="_blank" rel="noopener noreferrer">
                          {job.source || 'Remotive'} ↗
                        </a>
                      </div>
                    </div>
                    <span className="iq-remote">Remote</span>
                    <div className="iq-meta">
                      <span><Icon name="pin" />{locationOf(job) || 'Location unspecified'}</span>
                      <span>{job.salary?.trim() || 'Pay not listed'}</span>
                    </div>
                    <div className="iq-actions">
                      <span>{age && <><Icon name="time" />{age}</>}</span>
                      <button type="button" aria-pressed={saved}
                        aria-label={(saved ? 'Remove from shortlist' : 'Save job') + ' — ' + job.title}
                        onClick={() => toggleSavedJob(job)}>
                        <Icon name={saved ? 'saved' : 'save'} />{saved ? 'Saved' : 'Save job'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
            <div className="iq-end">
              {results.length > limit
                ? <button type="button" onClick={() => setLimit(limit + 24)}>Show more jobs</button>
                : <span>End of search results</span>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
