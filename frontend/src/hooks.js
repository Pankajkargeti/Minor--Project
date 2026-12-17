import { useEffect, useRef, useState } from 'react'
import { toggleMovie, updateJournal } from './library'
import { applyMovie, loadLibrary, saveMovie, social } from './libraryApi'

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

export function useLibrary() {
  const [library, setLibrary] = useState({ entries: {}, journal: {}, details: {}, loading: true })
  const [pending, setPending] = useState(false)
  const channel = useRef(null)

  useEffect(() => {
    let active = true
    const tabs = new BroadcastChannel('movie-tracker.library')
    channel.current = tabs
    tabs.onmessage = ({ data }) => {
      if (data.accountChanged) return location.reload()
      setLibrary(current => {
        if (current.account?.username !== data.user) return current
        if (data.profile) return { ...current, account: { ...current.account, profile: data.profile } }
        return applyMovie(current, data.id, data.item)
      })
    }
    loadLibrary().then(data => {
      if (active) setLibrary(data)
    }).catch(() => {
      if (active) setLibrary(current => ({ ...current, loading: false, unavailable: true }))
    })
    return () => {
      active = false
      tabs.close()
    }
  }, [])

  async function save(movie, changes) {
    setPending(true)
    try {
      const item = await saveMovie(movie, changes)
      setLibrary(current => applyMovie(current, movie.id, item))
      channel.current.postMessage({ id: movie.id, item, user: library.account?.username })
      return true
    } catch (error) {
      setLibrary(current => ({ ...current, error: 'Couldn’t save changes. ' + error.message }))
      return false
    } finally {
      setPending(false)
    }
  }

  function toggle(movie, status) {
    const next = toggleMovie(library.entries, movie.id, status)
    return save(movie, { status: next[movie.id] ?? null })
  }

  function write(movie, draft) {
    const entry = updateJournal(library.journal, movie.id, draft)[movie.id]
    const journal = entry ? {
      rating: entry.rating, review: entry.review, genres: entry.genres, public: Boolean(draft.public && entry.review),
      spoiler: Boolean(entry.review && draft.spoiler),
    } : null
    return save(movie, { journal })
  }

  async function saveProfile(profile) {
    await social('profile', profile, 'PUT')
    setLibrary(current => ({ ...current, account: { ...current.account, profile } }))
    channel.current.postMessage({ user: library.account.username, profile })
  }

  const busy = library.loading || library.unavailable || pending
  return { ...library, busy, toggle, write, saveProfile }
}

export function useShelf(movies) {
  const row = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  useEffect(() => {
    const el = row.current
    if (!el) return
    function sync() {
      const start = el.scrollLeft < 2
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
      setEdges(prev => prev.start === start && prev.end === end ? prev : { start, end })
    }
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    el.addEventListener('scroll', sync)
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', sync)
    }
  }, [movies])
  function move(direction, page = false) {
    const el = row.current
    const stride = el.children[1].offsetLeft - el.children[0].offsetLeft
    el.scrollBy({ left: direction * stride * (page ? Math.max(1, Math.round(el.clientWidth / stride)) : 1) })
  }
  return { row, edges, move }
}
