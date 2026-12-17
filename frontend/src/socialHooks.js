import { useEffect, useState } from 'react'
import { social } from './libraryApi'

// Keep the current feed visible during a refresh, but never reuse it for another filter.
export function useSocial(path, revision, poll = 0) {
  const [state, setState] = useState({})
  useEffect(() => {
    if (!path) return
    let active = true, timer
    async function load() {
      try {
        const data = await social(path)
        if (active) setState({ path, data })
      } catch (error) {
        if (active) setState({ path, error: error.message })
      }
      if (active && poll) timer = setTimeout(load, poll)
    }
    load()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [path, revision, poll])
  return state.path === path ? state : {}
}

export function useAction() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(task) {
    setBusy(true)
    setError('')
    try {
      await task()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return { error, busy, run }
}
