import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpDown, Bookmark, BookOpen, ChevronDown, CircleCheck, Compass,
  ArrowUp, Clock3, Film, Flame, Globe2, Grid2X2, Library, MessagesSquare, Keyboard, Moon, Palette, Search, SlidersHorizontal, Star, TrendingUp, Clapperboard, UsersRound, X,
} from 'lucide-react'
import { filterMovies, mergeMovies, stars } from './library'
import { useApi, useLibrary } from './hooks'
import { JournalEditor, EmptyJournal, Grid, Journal, Modal } from './Movies'
import Discovery from './Discovery'
import { collectionsFor, mixLanguages } from './recommendations'
import Profile from './Profile'
import { profileKey, readProfile } from './viewer'
import MoviePage from './MoviePage'
import Social, { AccountDialog } from './Social'
import MovieNight from './MovieNight'
import { SharedFavorites } from './Favorites'

function currentView() {
  if (new URLSearchParams(location.search).has('social')) return 'social'
  if (location.hash.startsWith('#top=')) return 'shared'
  if (new URLSearchParams(location.search).has('night')) return 'night'
  return history.state?.view ?? 'discover'
}

function currentMovie() {
  const id = window.location.pathname.match(/^\/movie\/([^/]+)\/?$/)?.[1]
  return id ? { id, film: history.state?.film, back: history.state?.back } : null
}

const views = {
  discover: ['Discover', Compass],
  browse: ['Browse', Grid2X2],
  night: ['Movie Night', Clapperboard],
  social: ['Reviews', MessagesSquare],
  watchlist: ['Watchlist', Bookmark],
  watched: ['Watched', CircleCheck],
  journal: ['Journal', BookOpen],
}
const libraryViews = ['watchlist', 'watched', 'journal']
const communityViews = ['social', 'night']
const navigation = {
  discover: views.discover,
  browse: views.browse,
  library: ['Library', Library, libraryViews],
  community: ['Community', UsersRound, communityViews],
}

function SectionTabs({ group, view, go }) {
  const [label, , sections] = navigation[group]
  return <div className={'section-tabs ' + group + '-tabs'} role="group" aria-label={label}>
    {sections.map(key => {
      const [name, Icon] = views[key]
      return <button key={key} aria-current={view === key ? 'page' : undefined} onClick={() => go(key)}>
        <Icon size={17} />{name}
      </button>
    })}
  </div>
}

const collections = {
  picks: ['Popular Picks', Flame],
  trending: ['Trending Now', TrendingUp],
  top: ['Top Rated', Star],
  world: ['World cinema', Globe2],
  quick: ['90 minutes or less', Clock3],
  animation: ['Animated worlds', Palette],
  classics: ['Timeless classics', Film],
  midnight: ['After midnight', Moon],
}
const defaults = { query: '', journalFilter: '', genre: '', sort: 'votes', mood: '', language: '', minutes: '', pair: null, spotlight: 0 }
const empty = []

function Header({ view, go, query, search, profile, stats, help }) {
  const input = useRef(null)
  useEffect(() => {
    function shortcut(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest('input,textarea,select,[contenteditable]')) return
      if (e.key === '?') help(true)
      if (e.key !== '/') return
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
        {Object.entries(navigation).map(([key, [label, Icon, sections]]) =>
          <button key={key} aria-current={view === key || sections?.includes(view) ? 'page' : undefined}
            onClick={() => go(sections?.[0] ?? key)}>
            <Icon size={18} />{label}
          </button>
        )}
      </nav>
      <label className="search">
        <Search size={18} />
        <input type="search" ref={input} aria-label={view === 'journal' ? 'Search journal' : 'Search movies'}
          placeholder={view === 'journal' ? 'Search journal...' : 'Search movies...'}
          value={query} maxLength={120} onChange={(event) => search(event.target.value)} />
        {query ? <button aria-label="Clear search" onClick={() => search('')}><X size={16} /></button> : <kbd>/</kbd>}
      </label>
      <button className="profile" aria-label="My profile and viewing stats" title="My profile and viewing stats" onClick={stats}>
        <img src={profile.avatar} alt="" />
      </button>
    </header>
  )
}

function Tools({ filters, update, genres, count, view, personalized }) {
  const defaultOrder = view === 'browse' && !filters.query ? 'Most rated' : 'Default order'
  return (
    <div className="tools">
      <strong aria-live="polite">{count.toLocaleString()} {count === 1 ? 'movie' : 'movies'}</strong>
      {view === 'journal' && <label>
        <BookOpen size={16} />
        <select aria-label="Journal entries" value={filters.journalFilter ?? ''}
          onChange={event => update({ journalFilter: event.target.value })}>
          <option value="">All entries</option>
          <option value="reviews">With reviews</option>
          {Array.from({ length: 10 }, (_, i) => 10 - i).map(score =>
            <option value={score} key={score}>{stars(score)} {score === 2 ? 'star' : 'stars'}</option>
          )}
        </select>
        <ChevronDown size={15} />
      </label>}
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
          {personalized && <option value="personal">For you</option>}
          <option value="votes">{view === 'journal' ? 'Last edited' : defaultOrder}</option>
          <option value="mine">My rating</option>
          <option value="rating">Catalog rating</option>
          <option value="year">Newest first</option>
          <option value="title">Title A–Z</option>
        </select>
        <ChevronDown size={15} />
      </label>
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState(currentMovie)
  const [view, setView] = useState(currentView)
  const [filters, setFilters] = useState(history.state?.filters ?? defaults)
  const [limit, setLimit] = useState(history.state?.limit ?? 24)
  const [dialog, setDialog] = useState(null)
  const [help, setHelp] = useState(false)
  const [socialVisit, setSocialVisit] = useState(0)
  const [auth, setAuth] = useState(false)
  const [stats, setStats] = useState(false)
  const [guest, setGuest] = useState(readProfile)
  useEffect(() => {
    function sync(event) {
      if (!event.key || event.key === profileKey) setGuest(readProfile())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const library = useLibrary()
  const profile = library.account?.profile ?? guest
  const preferred = profile.preferredLanguages ?? empty
  function setProfile(next) {
    if (library.account) return library.saveProfile(next)
    localStorage.setItem(profileKey, JSON.stringify(next))
    setGuest(next)
  }
  const catalog = useApi('movies')
  const picks = useApi('picks')
  const trending = useApi('trending')
  const search = filters.query.trim()
  const inLibrary = libraryViews.includes(view)
  const live = useApi(search.length >= 2 && !inLibrary ? 'search?q=' + encodeURIComponent(search) : null, 320)
  const home = view === 'discover' && !search
  const personalized = view === 'browse' && !search && preferred.length > 0
  const signIn = library.account ? undefined : () => setAuth(true)
  const posters = { library, open, signIn }

  useEffect(() => {
    function restore(event) {
      setDialog(null)
      setStats(false)
      setAuth(false)
      setHelp(false)
      setPage(currentMovie())
      setView(currentView())
      setFilters(event.state?.filters ?? defaults)
      setLimit(event.state?.limit ?? 24)
    }
    history.scrollRestoration = 'manual'
    window.addEventListener('popstate', restore)
    return () => {
      history.scrollRestoration = 'auto'
      window.removeEventListener('popstate', restore)
    }
  }, [])

  useLayoutEffect(() => {
    window.scrollTo(0, history.state?.scroll ?? 0)
  }, [page])

  function navigate(path, state) {
    history.replaceState({ ...history.state, view, filters, limit, scroll: window.scrollY }, '')
    history.pushState(state, '', path)
    setPage(currentMovie())
  }

  function open(film, edit = false) {
    if (edit) return setDialog({ movie: library.details[film.id] ?? film })
    navigate('/movie/' + film.id, { film, back: page ? 'Back' : 'Back to ' + title })
  }

  function update(next, resetLimit = true) {
    setFilters((prev) => ({ ...prev, ...next }))
    if (resetLimit) setLimit(24)
  }

  function go(nextView, genre = '', journalFilter = '') {
    if (nextView === 'social') return visitSocial()
    const nextFilters = { ...defaults, genre, journalFilter }
    if (nextView === 'browse' && preferred.length) nextFilters.sort = 'personal'
    if (page || communityViews.includes(view) || view === 'shared' || nextView === 'night' || inLibrary || libraryViews.includes(nextView)) {
      navigate(nextView === 'night' ? '/?night' : '/', { view: nextView, filters: nextFilters })
    }
    setView(nextView)
    update(nextFilters)
    window.scrollTo(0, 0)
  }

  function visitSocial(section = 'feed') {
    navigate('/?social=' + encodeURIComponent(section), { view: 'social', filters: defaults })
    setSocialVisit(v => v + 1)
    setView('social')
    update(defaults)
    window.scrollTo(0, 0)
  }

  function enterNight(code) {
    navigate('/?night=' + encodeURIComponent(code), { view: 'night', filters: defaults })
    setView('night')
    update(defaults)
    window.scrollTo(0, 0)
  }
  const code = new URLSearchParams(location.search).get('night') || ''

  const movies = catalog.data ?? empty
  const sections = useMemo(() => ({
    ...collectionsFor(movies, picks.data ?? empty, trending.data ?? empty, preferred),
    catalog: mergeMovies(picks.data ?? empty, movies),
  }), [picks.data, trending.data, movies, preferred])
  const all = useMemo(() => mergeMovies(
    picks.data ?? empty, Object.values(library.details), trending.data ?? empty, movies,
  ), [picks.data, library.details, trending.data, movies])
  const genres = useMemo(() => [...new Set([
    ...all.flatMap((movie) => movie.genres),
    ...Object.values(library.journal).flatMap((entry) => entry.genres ?? []),
  ])].sort(), [all, library.journal])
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
    const matches = filterMovies(list, library.entries, {
      ...filters, view: inLibrary ? view : 'discover', query: inLibrary ? search : '',
    }, library.journal)
    return personalized && filters.sort === 'personal' ? mixLanguages(matches, preferred) : matches
  }, [view, home, all, sections, search, inLibrary, movies, live.data, filters, library.entries, library.journal, personalized, preferred])
  const loading = library.loading || catalog.loading || picks.loading || live.loading || (view === 'trending' && trending.loading)
  const Listing = view === 'journal' ? Journal : Grid
  const filtered = search || filters.genre || filters.journalFilter
  const title = search && !inLibrary ? 'Search results' : view === 'shared' ? 'Top 4' : (views[view] ?? collections[view])[0]

  return (
    <>
      <Header profile={profile} help={setHelp} view={page ? null : view} go={go} query={page ? '' : filters.query} stats={() => setStats(true)}
        search={(query) => {
          if (page || view === 'night' || view === 'social' || view === 'shared') go('discover')
          update({ query, genre: '', sort: !query && view === 'browse' && preferred.length ? 'personal' : 'votes' })
          window.scrollTo(0, 0)
        }} />
      <main className={'wrap' + (home && !page ? ' discover' : '')}>
        {library.unavailable && <p role="alert">Couldn’t load your library. <button onClick={() => window.location.reload()}>Retry</button></p>}
        {library.warning && <p role="alert">{library.warning}</p>}
        {library.error && !dialog && <p role="alert">{library.error}</p>}
        {(catalog.error || picks.error) && <p role="alert">Part of the catalog couldn’t load. <button onClick={() => window.location.reload()}>Retry</button></p>}
        {!page && communityViews.includes(view) && <SectionTabs group="community" view={view} go={go} />}
        {page ? (
          <MoviePage visit={visitSocial} key={page.id} id={page.id}
            browse={genre => go('browse', genre)}
            film={page.film ?? all.find(m => String(m.id) === page.id || m.imdbId === page.id)}
            backLabel={page.back ?? 'Discover'} back={() => page.back ? history.back() : go('discover')}
            edit={movie => setDialog({ movie })} {...posters} />
        ) : view === 'social' ? (
          <Social key={socialVisit + location.search} section={new URLSearchParams(location.search).get('social') || 'feed'}
            visit={visitSocial} catalog={sections.catalog} go={go} editProfile={() => setStats(true)} {...posters} />
        ) : view === 'night' ? (
          <MovieNight key={code} code={code} enter={enterNight} profile={profile} catalog={sections.catalog}
            loading={loading} go={go} {...posters} />
        ) : view === 'shared' ? (
          loading ? <p role="status">Loading favorites…</p> : <SharedFavorites catalog={sections.catalog} go={go} {...posters} />
        ) : home ? (
          <Discovery sections={sections} collections={collections} filters={filters} go={go} update={update}
            preferred={preferred} saveLanguages={codes => setProfile({ ...profile, preferredLanguages: codes })}
            limit={limit} more={() => setLimit(limit + 24)} loading={loading} {...posters} />
        ) : (
          <section className="listing">
            {collections[view] && !search && <button className="back" onClick={() => go('discover')}>← Discover</button>}
            <h1>{inLibrary ? 'My Library' : title}</h1>
            {inLibrary && <SectionTabs group="library" view={view} go={go} />}
            <Tools filters={filters} update={update} genres={genres} count={results.length} view={view} personalized={personalized} />
            {live.error && <p role="status">Live search is unavailable. Showing local matches.</p>}
            {live.loading && <p role="status">Searching online…</p>}
            {results.length > 0 && <Listing movies={results.slice(0, limit)} {...posters}
              preferred={!search && !inLibrary ? preferred : undefined} />}
            {!results.length && !loading && <div className="empty">
              {filtered ? 'No movies match your filters.' : view === 'journal' ?
                <EmptyJournal picks={sections.picks} /> : view === 'watched' ? 'Movies you mark as watched will appear here.' :
                view === 'watchlist' ? 'Save a movie to your watchlist to see it here.' : 'No movies here yet.'}
              <button className="action primary" onClick={() => filtered ? update(defaults) : go('discover')}>
                {filtered ? 'Clear filters' : 'Discover movies'}
              </button>
            </div>}
            {results.length > limit && <button className="action glass more" onClick={() => setLimit(limit + 24)}>Show more movies</button>}
          </section>
        )}
        <footer>
          <button onClick={() => setHelp(true)}><Keyboard size={18} />Shortcuts</button>
          <button onClick={() => window.scrollTo(0, 0)}>Back to top <ArrowUp size={16} /></button>
        </footer>
      </main>
      {dialog && <JournalEditor {...dialog} close={() => setDialog(null)} library={library} />}
      {help && <Modal close={() => setHelp(false)}>
        <h2 id="dialog-title">Keyboard shortcuts</h2>
        <dl className="shortcuts">
          {Object.entries({ '/': 'Search', '?': 'Show shortcuts', '← →': 'Switch spotlight films',
            F: 'Cinema mode in the spotlight', S: 'Surprise me in Discover', Esc: 'Close dialog' }).map(([key, label]) =>
            <div key={key}><dt>{label}</dt><dd><kbd>{key}</kbd></dd></div>)}
        </dl>
      </Modal>}
      {auth && <AccountDialog close={() => setAuth(false)} />}
      {stats && <Profile visit={visitSocial} signIn={signIn} profile={profile} setProfile={setProfile} movies={all} catalog={sections.catalog} library={library}
        open={open} go={go} close={() => setStats(false)} />}
    </>
  )
}
