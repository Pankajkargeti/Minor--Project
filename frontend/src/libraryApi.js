import { detailsKey, journalKey, readJournal, readLibrary, storageKey } from './library.js'

const migratedKey = 'movie-tracker.imported.v1'

let viewer

export function social(path, body, method = body ? 'POST' : 'GET') {
  return request('/social/' + path, method, body)
}

export async function requestNight(code, body, retries = 3) {
  const path = '/nights' + (code ? '/' + encodeURIComponent(code) : '')
  try {
    return await request(path, body ? 'POST' : 'GET', body)
  } catch (error) {
    if (error.status === 409 && retries && ['join', 'vote'].includes(body?.type)) {
      return requestNight(code, body, retries - 1)
    }
    throw error
  }
}

export async function changeAccount(action, credentials = {}) {
  await social(action, credentials)
  // useLibrary receives this in the current tab too. Let it reload each tab once.
  const tabs = new BroadcastChannel('movie-tracker.library')
  tabs.postMessage({ accountChanged: true })
  tabs.close()
}

async function request(path = '', method = 'GET', body) {
  const response = await fetch('/api/library' + path, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(viewer && { 'X-Tracker-User': viewer }),
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const message = (await response.json().catch(() => null))?.error
    throw Object.assign(new Error(message || 'Library unavailable.'), { status: response.status })
  }
  if (response.status !== 204) return response.json()
}

export async function loadLibrary() {
  const library = await request()
  viewer = library.account?.username ?? 'guest:'
  if (library.account) return library
  // Keep the old keys as a backup. Mark completion only after all batches succeed.
  try {
    if (localStorage.getItem(migratedKey)) return library
    const entries = readLibrary(localStorage.getItem(storageKey))
    const journal = readJournal(localStorage.getItem(journalKey))
    const ids = Object.keys({ ...entries, ...journal })
    if (!ids.length) return library
    let details
    try {
      details = JSON.parse(localStorage.getItem(detailsKey))
    } catch {
      // The server can restore missing catalog snapshots by numeric ID.
    }
    while (ids.length) {
      const items = ids.splice(0, 50).map(key => ({
        id: key.startsWith('tt') ? key : Number(key),
        movie: details?.[key], status: entries[key], journal: journal[key],
      }))
      await request('/import', 'POST', items)
    }
    localStorage.setItem(migratedKey, '1')
  } catch {
    return { ...library, warning: 'Couldn’t import all browser saves. Your original data is still in this browser.' }
  }
  return request()
}

export function saveMovie(movie, changes) {
  return request('/' + movie.id, 'PATCH', { movie, ...changes })
}

export function applyMovie(library, id, item) {
  const entries = { ...library.entries }
  const journal = { ...library.journal }
  const details = { ...library.details }
  if (item?.status) entries[id] = item.status
  else delete entries[id]
  if (item?.journal) journal[id] = item.journal
  else delete journal[id]
  if (item?.movie) details[id] = item.movie
  else delete details[id]
  return { ...library, entries, journal, details, error: null }
}
