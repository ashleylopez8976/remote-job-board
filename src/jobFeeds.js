// Remote IQ uses the Remotive field names for both feeds.
const feeds = [
  { name: 'Remotive', url: 'https://remotive.com/api/remote-jobs?limit=10' },
  { name: 'Jobicy', url: 'https://jobicy.com/api/jobs?count=10&geo=usa' },
]

function formatPay(job) {
  const min = job.salaryMin
  const max = job.salaryMax
  const currency = job.salaryCurrency || ''
  const amount = n => Number(n).toLocaleString('en-US')
  const prefix = currency === 'USD' ? '$' : currency ? currency + ' ' : ''
  if (!(min > 0 || max > 0)) return ''
  const range = min > 0 && max > 0 && min !== max
    ? prefix + amount(min) + ' – ' + prefix + amount(max)
    : (min > 0 ? 'From ' : 'Up to ') + prefix + amount(min || max)
  return [range, job.salaryPeriod].filter(Boolean).join(' ')
}

function normalizeJobicy(job) {
  // Keep existing positive Remotive IDs intact. Job details use numeric route IDs.
  const id = Number(job.id)
  if (!Number.isSafeInteger(id) || id <= 0 || !job.jobTitle || !job.companyName ||
      !/^https:\/\/(www\.)?jobicy\.com\//i.test(job.url) ||
      Date.parse(job.expiryDate) <= Date.now()) return null
  const type = Array.isArray(job.jobType) ? job.jobType[0] : job.jobType
  return {
    id: -id,
    source: 'Jobicy',
    url: job.url,
    title: job.jobTitle.trim(),
    company_name: job.companyName.trim(),
    company_logo: job.companyLogo || '',
    category: [job.jobIndustry].flat().filter(Boolean).join(', '),
    job_type: (type || '').toLowerCase().replace(/[- ]+/g, '_'),
    candidate_required_location: job.jobGeo === 'USA' ? 'United States' : (job.jobGeo || ''),
    salary: formatPay(job),
    publication_date: job.pubDate,
    description: job.jobDescription || job.jobExcerpt || '',
  }
}

async function fetchFeed(feed, signal) {
  const response = await fetch(feed.url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  })
  if (!response.ok) throw new Error(feed.name + ' returned ' + response.status)
  const data = await response.json()
  if (!Array.isArray(data.jobs)) throw new Error('Unexpected response from ' + feed.name)
  if (feed.name === 'Jobicy') return data.jobs.map(normalizeJobicy).filter(Boolean)
  return data.jobs.map(job => ({ ...job, source: feed.name }))
}

function listingKey(job) {
  return [job.company_name, job.title, job.candidate_required_location]
    .map(value => (value || '').trim().toLowerCase().replace(/\s+/g, ' '))
    .join('|')
}

export async function fetchJobFeeds(signal) {
  const results = await Promise.allSettled(feeds.map(feed => fetchFeed(feed, signal)))
  if (signal.aborted) return []
  const jobs = []
  const seen = new Set()
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      console.warn(feeds[i].name + ' could not load:', result.reason)
      return
    }
    for (const job of result.value) {
      const key = listingKey(job)
      if (!seen.has(key)) jobs.push(job)
      seen.add(key)
    }
  })
  if (results.every(result => result.status === 'rejected') ||
      (jobs.length === 0 && results.some(result => result.status === 'rejected'))) {
    throw new Error('Could not retrieve job listings')
  }
  return jobs.sort((a, b) => (Date.parse(b.publication_date) || 0) -
    (Date.parse(a.publication_date) || 0))
}
