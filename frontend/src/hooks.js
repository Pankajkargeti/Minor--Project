import { useEffect, useState } from 'react'
import { detailsKey, readLibrary, storageKey, toggleMovie } from './library'

export function useApi(path, delay = 0) {
  const [result, setResult] = useState({})
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/' + path, { signal: controller.signal })
        if (!response.ok) throw new Error('Request failed')
        const data = await response.json()
        if (!controller.signal.aborted) setResult({ path, data })
      } catch {
        if (!controller.signal.aborted) setResult({ path, error: true })
      }
    }, delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [path, delay])
  return path && result.path === path ? result : { loading: Boolean(path) }
}

function initialLibrary() {
  try {
    const entries = readLibrary(localStorage.getItem(storageKey))
    let details = {}
    try {
      const cached = JSON.parse(localStorage.getItem(detailsKey) ?? '{}')
      details = Object.fromEntries(Object.entries(cached).filter(([id, film]) =>
        entries[id] && String(film?.id) === id && typeof film.title === 'string' &&
        Array.isArray(film.genres) && (!film.rating || Number.isFinite(film.rating)),
      ))
    } catch {
      // A damaged metadata cache must not discard the original library.
    }
    return { entries, details }
  } catch {
    return { entries: {}, details: {}, error: true }
  }
}

export function useLibrary() {
  const [library, setLibrary] = useState(initialLibrary)
  useEffect(() => {
    function sync(event) {
      if ([storageKey, detailsKey, null].includes(event.key)) setLibrary(initialLibrary())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function toggle(movie, status) {
    const entries = toggleMovie(library.entries, movie.id, status)
    const details = { ...library.details }
    // A live-only title may have left the trending feed by the next visit.
    if (entries[movie.id]) details[movie.id] = movie
    else delete details[movie.id]
    try {
      if (!library.error) {
        localStorage.setItem(detailsKey, JSON.stringify(details))
        localStorage.setItem(storageKey, JSON.stringify(entries))
      }
      setLibrary({ ...library, entries, details })
    } catch {
      setLibrary({ entries, details, error: true })
    }
  }

  return { ...library, toggle }
}
