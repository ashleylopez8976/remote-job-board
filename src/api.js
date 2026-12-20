export function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('X-Tracker-Request', '1')

  return fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  })
}