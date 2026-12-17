import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpDown, Bookmark, ChevronDown, ChevronRight, CircleCheck, Compass,
  Flame, Grid2X2, Search, SlidersHorizontal, Star, TrendingUp, X,
} from 'lucide-react'
import { filterMovies, mergeMovies } from './library'
import { useApi, useLibrary } from './hooks'
import { Details, duration, Grid, Modal, Spotlight } from './Movies'

const views = {
  discover: ['Discover', Compass],
  browse: ['Browse', Grid2X2],
  watchlist: ['Watchlist', Bookmark],
  watched: ['Watched', CircleCheck],
}
const collections = {
  picks: ['Popular Picks', Flame],
  trending: ['Trending Now', TrendingUp],
  top: ['Top Rated', Star],
}
const defaults = { query: '', genre: '', sort: 'votes' }
const empty = []

function Header({ view, go, query, search, stats }) {
  const input = useRef(null)
  useEffect(() => {
    function shortcut(e) {
      if (e.key !== '/' || document.querySelector('dialog[open]') || e.target === input.current) return
      e.preventDefault()
      input.current.focus()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  return (
    <header className="wrap">
      <button className="brand" onClick={() => go('discover')}>
        <img src="/mark.svg" alt="" />MovieTracker
      </button>
      <nav aria-label="Main">
        {Object.entries(views).map(([key, [label, Icon]]) =>
          <button key={key} aria-current={view === key ? 'page' : undefined} onClick={() => go(key)}>
            <Icon size={18} />{label}
          </button>
        )}
      </nav>
      <label className="search">
        <Search size={18} />
        <input type="search" ref={input} aria-label="Search movies" placeholder="Search movies..."
          value={query} maxLength={120} onChange={(event) => search(event.target.value)} />
        {query ? <button aria-label="Clear search" onClick={() => search('')}><X size={16} /></button> : <kbd>/</kbd>}
      </label>
      <button className="profile" aria-label="My viewing stats" title="My viewing stats" onClick={stats}>
        <img src="/avatar.svg" alt="" />
      </button>
    </header>
  )
}

function Tools({ filters, update, genres, count, view }) {
  return (
    <div className="tools">
      <strong aria-live="polite">{count.toLocaleString()} {count === 1 ? 'movie' : 'movies'}</strong>
      <label>
        <SlidersHorizontal size={16} />
        <select aria-label="Genre" value={filters.genre} onChange={(e) => update({ genre: e.target.value })}>
          <option value="">All genres</option>
          {genres.map((genre) => <option key={genre}>{genre}</option>)}
        </select>
        <ChevronDown size={15} />
      </label>
      <label>
        <ArrowUpDown size={16} />
        <select aria-label="Sort movies" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
          <option value="votes">{view === 'browse' && !filters.query ? 'Most rated' : 'Default order'}</option>
          <option value="rating">Highest rated</option>
          <option value="year">Newest first</option>
          <option value="title">Title A–Z</option>
        </select>
        <ChevronDown size={15} />
      </label>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState('discover')
  const [filters, setFilters] = useState(defaults)
  const [limit, setLimit] = useState(24)
  const [film, setFilm] = useState(null)
  const [stats, setStats] = useState(false)
  const library = useLibrary()
  const catalog = useApi('movies')
  const picks = useApi('picks')
  const trending = useApi('trending')
  const search = filters.query.trim()
  const inLibrary = ['watchlist', 'watched'].includes(view)
  const live = useApi(search.length >= 2 && !inLibrary ? 'search?q=' + encodeURIComponent(search) : null, 320)
  const home = view === 'discover' && !search
  const posters = { library, open: setFilm }

  function update(next) {
    setFilters((prev) => ({ ...prev, ...next }))
    setLimit(24)
  }

  function go(page) {
    setView(page)
    update(defaults)
    window.scrollTo(0, 0)
  }

  const movies = catalog.data ?? empty
  const sections = useMemo(() => ({
    picks: picks.data ?? empty,
    trending: trending.data ?? empty,
    top: movies.filter((m) => m.votes >= 500).sort((a, b) => b.rating - a.rating),
  }), [picks.data, trending.data, movies])
  const all = useMemo(() => mergeMovies(
    sections.picks, Object.values(library.details), sections.trending, movies,
  ), [sections, library.details, movies])
  const genres = useMemo(() => [...new Set(all.flatMap((movie) => movie.genres))].sort(), [all])
  const results = useMemo(() => {
    if (home) return empty
    let list = sections[view] ?? all
    if (search && !inLibrary) {
      const matches = live.data ?? empty
      // Online search includes alternate titles. Prefer complete metadata for known films.
      const known = new Map(all.map((movie) => [movie.id, movie]))
      list = mergeMovies(matches.map((m) => known.get(m.id) ?? m),
        all.filter((m) => m.title.toLowerCase().includes(search.toLowerCase())))
    } else if (view === 'browse') {
      list = mergeMovies(movies, all)
    }
    return filterMovies(list, library.entries, {
      ...filters, view: inLibrary ? view : 'discover', query: inLibrary ? search : '',
    })
  }, [view, home, all, sections, search, inLibrary, movies, live.data, filters, library.entries])
  const watched = all.filter((m) => library.entries[m.id] === 'watched')
  const loading = catalog.loading || picks.loading || live.loading || (view === 'trending' && trending.loading)
  const title = search && !inLibrary ? 'Search results' : (views[view] ?? collections[view])[0]

  return (
    <>
      <Header view={view} go={go} query={filters.query} stats={() => setStats(true)}
        search={(query) => {
          update({ query, genre: '', sort: 'votes' })
          window.scrollTo(0, 0)
        }} />
      <main className="wrap">
        {library.error && <p role="alert">Browser storage unavailable. Changes will last until you reload.</p>}
        {(catalog.error || picks.error) && <p role="alert">Part of the catalog couldn’t load. <button onClick={() => window.location.reload()}>Retry</button></p>}
        {home ? (
          <>
            {picks.loading ? <div className="hero loading" /> :
              <Spotlight picks={sections.picks} {...posters} />}
            {Object.entries(collections).map(([key, [name, Icon]]) => sections[key].length > 0 && (
              <section className="collection" key={key}>
                <div className="heading">
                  <h2><Icon size={25} />{name}</h2>
                  <button aria-label={'View all ' + name} onClick={() => go(key)}>View all <ChevronRight size={17} /></button>
                </div>
                <Grid movies={sections[key].slice(0, 6)} shelf {...posters} />
              </section>
            ))}
            {trending.error && <p role="status">Live trends are unavailable. You can still browse the local catalog.</p>}
          </>
        ) : (
          <section className="listing">
            {collections[view] && !search && <button className="back" onClick={() => go('discover')}>← Discover</button>}
            <h1>{title}</h1>
            <Tools filters={filters} update={update} genres={genres} count={results.length} view={view} />
            {live.error && <p role="status">Live search is unavailable. Showing local matches.</p>}
            {live.loading && <p role="status">Searching online…</p>}
            {results.length > 0 ? <Grid movies={results.slice(0, limit)} {...posters} /> :
              !loading && <div className="empty">
                {search || filters.genre ? 'No movies match your filters.' : 'No movies here yet.'}
                <button className="action primary" onClick={() => search || filters.genre ? update(defaults) : go('discover')}>
                  {search || filters.genre ? 'Clear filters' : 'Discover movies'}
                </button>
              </div>}
            {results.length > limit && <button className="action glass more" onClick={() => setLimit(limit + 24)}>Show more movies</button>}
          </section>
        )}
        <footer>Movie Tracker · Your library is saved in this browser</footer>
      </main>
      {film && <Details film={film} close={() => setFilm(null)} library={library} />}
      {stats && <Modal close={() => setStats(false)}>
        <h2 id="dialog-title">My viewing stats</h2>
        <div className="stats">
          <p><b>{Object.values(library.entries).filter((s) => s === 'watchlist').length}</b>Watchlist</p>
          <p><b>{watched.length}</b>Watched</p>
          <p><b>{duration(watched.reduce((sum, m) => sum + (m.runtime ?? 0), 0)) || '0h'}</b>Time watched</p>
        </div>
        <p>Based on movies saved in this browser and their known runtimes.</p>
      </Modal>}
    </>
  )
}
