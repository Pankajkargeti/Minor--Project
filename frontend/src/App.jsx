import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpDown,
  Bookmark,
  Check,
  ChevronDown,
  Clapperboard,
  Eye,
  Film,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { filterMovies, readLibrary, storageKey, toggleMovie } from './library'

const views = { discover: 'Discover', watchlist: 'Watchlist', watched: 'Watched' }
const headings = {
  discover: 'Find your next film',
  watchlist: 'Your watchlist',
  watched: 'Films you’ve seen',
}
const defaults = { query: '', genre: '', sort: 'votes' }
const pageSize = 24

function initialLibrary() {
  try {
    return { entries: readLibrary(localStorage.getItem(storageKey)), error: false }
  } catch {
    return { entries: {}, error: true }
  }
}

function MovieRow({ movie, status, onToggle }) {
  const { title, year, runtime, genres } = movie
  const duration =
    runtime &&
    [Math.floor(runtime / 60) + 'h', (runtime % 60) + 'm']
      .filter((part) => !part.startsWith('0'))
      .join(' ')
  return (
    <li>
      <div className="film">
        <h2>{title}</h2>
        <p>{[year, duration, genres.slice(0, 3).join(', ')].filter(Boolean).join('  ·  ')}</p>
      </div>
      <div className="actions">
        {['watchlist', 'watched'].map((key) => {
          const active = status === key
          const Icon = key === 'watchlist' ? Bookmark : active ? Check : Eye
          const action = active ? 'Remove from ' + views[key] : 'Add to ' + views[key]
          return (
            <button
              key={key}
              aria-pressed={active}
              aria-label={action + ' — ' + title}
              title={action}
              onClick={() => onToggle(movie.id, key)}
            >
              <Icon size={17} fill={active && key === 'watchlist' ? 'currentColor' : 'none'} />
              <span>{views[key]}</span>
            </button>
          )
        })}
      </div>
    </li>
  )
}

export default function App() {
  const [movies, setMovies] = useState(null)
  const [failed, setFailed] = useState(false)
  const [library, setLibrary] = useState(initialLibrary)
  const [view, setView] = useState('discover')
  const [filters, setFilters] = useState(defaults)
  const [limit, setLimit] = useState(pageSize)

  useEffect(() => {
    fetch('/api/movies')
      .then((response) => {
        if (!response.ok) throw new Error('Catalog unavailable')
        return response.json()
      })
      .then(setMovies)
      .catch(() => setFailed(true))

    function sync(event) {
      if (event.key === storageKey || event.key === null) setLibrary(initialLibrary())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function toggle(id, status) {
    const entries = toggleMovie(library.entries, id, status)
    try {
      if (!library.error) localStorage.setItem(storageKey, JSON.stringify(entries))
      setLibrary({ ...library, entries })
    } catch {
      setLibrary({ entries, error: true })
    }
  }

  function update(next) {
    setFilters({ ...filters, ...next })
    setLimit(pageSize)
  }

  function navigate(key) {
    setView(key)
    update(defaults)
    window.scrollTo(0, 0)
  }

  const genres = useMemo(
    () => [...new Set((movies ?? []).flatMap((movie) => movie.genres))].sort(),
    [movies],
  )
  const results = useMemo(
    () => filterMovies(movies ?? [], library.entries, { view, ...filters }),
    [movies, library.entries, view, filters],
  )
  const statuses = Object.values(library.entries)
  const filtering = filters.query || filters.genre

  return (
    <>
      <header>
        <div className="wrap">
          <div className="top">
            <div className="brand">
              <Clapperboard size={26} /> Movie Tracker
            </div>
            <nav aria-label="Library">
              {Object.entries(views).map(([key, label]) => (
                <button
                  key={key}
                  aria-current={view === key ? 'page' : undefined}
                  onClick={() => navigate(key)}
                >
                  {label}
                  {key !== 'discover' && <span>{statuses.filter((s) => s === key).length}</span>}
                </button>
              ))}
            </nav>
          </div>
          <div className="hero">
            <h1>
              {headings[view]}
              <em>.</em>
            </h1>
            <label className="search">
              <Search size={21} />
              <input
                type="search"
                aria-label="Search by movie title"
                placeholder="Search by movie title"
                value={filters.query}
                onChange={(event) => update({ query: event.target.value })}
              />
            </label>
            <div className="reel" aria-hidden="true">
              <Film />
            </div>
          </div>
        </div>
      </header>
      <main className="wrap">
        {library.error && (
          <p role="alert">Browser storage unavailable. Changes will last until you reload.</p>
        )}
        <div className="tools">
          <strong aria-live="polite">
            {movies &&
              results.length.toLocaleString('en-US') + (results.length === 1 ? ' film' : ' films')}
          </strong>
          <label>
            <SlidersHorizontal size={16} />
            <select
              aria-label="Genre"
              value={filters.genre}
              onChange={(e) => update({ genre: e.target.value })}
            >
              <option value="">All genres</option>
              {genres.map((genre) => (
                <option key={genre}>{genre}</option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
          <label>
            <ArrowUpDown size={16} />
            <select
              aria-label="Sort films"
              value={filters.sort}
              onChange={(e) => update({ sort: e.target.value })}
            >
              <option value="votes">Most rated</option>
              <option value="year">Newest first</option>
              <option value="title">Title A–Z</option>
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
        {failed ? (
          <div className="empty" role="alert">
            Couldn’t load the catalog.
            <button onClick={() => window.location.reload()}>Try again</button>
          </div>
        ) : !movies ? (
          <p role="status">Loading films…</p>
        ) : !results.length ? (
          <div className="empty">
            {filtering ? 'No films match your search.' : 'No films here yet.'}
            <button onClick={() => (filtering ? update(defaults) : navigate('discover'))}>
              {filtering ? 'Clear filters' : 'Browse films'}
            </button>
          </div>
        ) : (
          <ul>
            {results.slice(0, limit).map((movie) => (
              <MovieRow
                key={movie.id}
                movie={movie}
                status={library.entries[movie.id]}
                onToggle={toggle}
              />
            ))}
          </ul>
        )}
        {results.length > limit && (
          <button className="more" onClick={() => setLimit(limit + pageSize)}>
            Show more films
          </button>
        )}
        <footer>Watchlist and watched films are saved in this browser.</footer>
      </main>
    </>
  )
}
