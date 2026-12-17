import { useEffect, useRef, useState } from 'react'
import {
  Bookmark, Check, ChevronLeft, ChevronRight, CircleCheck, Film,
  Compass, Drama, Ghost, Heart, Info, Laugh, MessageSquareText, Orbit, Pencil,
  Plus, ScanEye, Maximize, Play, Star, Swords, WandSparkles, X,
} from 'lucide-react'
import { genreName, genreColor } from './genres'
import { languageName } from './recommendations'
import { stars } from './library'
import { MyRating, RatingCount } from './Stars'
import ReviewForm from './ReviewForm'

const posters = import.meta.glob('./posters/*.webp', { query: '?url', import: 'default', eager: true })
const slides = ['tt15239678', 'tt0816692', 'tt1877830', 'tt9362722', 'tt15398776']

export function duration(minutes) {
  if (!minutes) return ''
  const hours = Math.floor(minutes / 60)
  return [hours && hours + 'h', minutes % 60 && minutes % 60 + 'm'].filter(Boolean).join(' ')
}

function Rating({ movie }) {
  if (!movie.rating) return null
  return <span className="rating" title={(movie.ratingSource ?? 'Catalog') + ' rating out of 5'}>
    <Star fill="currentColor" size={15} />{stars(movie.rating).toFixed(1)}<small>/5</small>
    <RatingCount votes={movie.votes} />
  </span>
}

export function Meta({ movie, genres = movie.genres }) {
  const labels = genres.slice(0, 2).map(genreName)
  return (
    <div className="meta">
      <Rating movie={movie} />
      {[movie.year, duration(movie.runtime), labels.join(', ')].filter(Boolean).map((text) =>
        <span key={text}>{text}</span>
      )}
    </div>
  )
}

export function SaveButton({ movie, library, compact }) {
  const saved = library.entries[movie.id] === 'watchlist'
  const Icon = saved ? Check : Plus
  return (
    <button className={compact ? 'action glass' : 'action primary'} aria-label={saved ? 'Remove from Watchlist' : 'Add to Watchlist'} disabled={library.busy} aria-pressed={saved} onClick={() => library.toggle(movie, 'watchlist')}>
      <Icon size={20} strokeWidth={2.4} />Watchlist
    </button>
  )
}

export function backdrop(imdbId) {
  if (!imdbId) return null
  return slides.includes(imdbId) ? '/spotlight/' + imdbId + '.webp' :
    'https://images.metahub.space/background/medium/' + imdbId + '/img'
}

export function MovieLink({ movie, open, ...props }) {
  return <a {...props} href={'/movie/' + movie.id} onClick={event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    open(movie)
  }} />
}

function TitleArt({ movie }) {
  if (movie.imdbId !== 'tt15239678') return movie.title
  return (
    <>
      <span className="sr-only">{movie.title}</span>
      <span className="dune-title" aria-hidden="true">
        <svg viewBox="0 0 480 66" fill="none" stroke="currentColor" strokeWidth="5.5" aria-hidden="true">
          <path d="M1 3h32a30 30 0 0 1 0 60H1 M139 1v32a30 30 0 0 0 60 0V1 M277 65V33a30 30 0 0 1 60 0v32 M479 3h-32a30 30 0 0 0 0 60h32" />
          <path d="M391 33h89" strokeWidth="1"/>
          <circle className="sun" cx="448" cy="33" r="3.6" fill="currentColor" stroke="none" />
        </svg>
        <span>Part Two</span>
      </span>
    </>
  )
}

export function Spotlight({ picks, library, open, index, setIndex }) {
  const [cinema, setCinema] = useState(false)
  const start = useRef(null)
  const films = slides.map(id => picks.find(m => m.imdbId === id)).filter(Boolean)
  const movie = films[index]
  const count = films.length
  const step = n => setIndex((index + n + count) % count)
  useEffect(() => {
    function shortcuts(e) {
      if (!count || e.altKey || e.metaKey || e.ctrlKey || e.target.closest('input,textarea,select,dialog,[contenteditable]') ||
        document.querySelector('dialog[open]') || window.scrollY > window.innerHeight / 2) return
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key.toLowerCase() === 'f') setCinema(true)
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  }, [count, index, setIndex])

  if (!movie) return null
  const entry = library.journal[movie.id]
  return (
    <section className="hero" aria-label="Movie spotlight" aria-roledescription="carousel"
      onTouchStart={e => { start.current = e.touches[0] }}
      onTouchEnd={e => {
        if (!start.current) return
        const dx = start.current.clientX - e.changedTouches[0].clientX
        const dy = start.current.clientY - e.changedTouches[0].clientY
        if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) step(Math.sign(dx))
        start.current = null
      }}>
      <img className="scene" key={movie.id} data-film={movie.imdbId} alt=""
        src={backdrop(movie.imdbId)} fetchPriority="high" />
      <div className="hero-copy" aria-live="polite" key={'copy-' + movie.id}>
        <div className="eyebrow"><span /> Spotlight</div>
        <h1 className={movie.title.length > 20 ? 'long' : ''}>
          <MovieLink movie={movie} open={open} aria-label={movie.title}><TitleArt movie={movie} /></MovieLink>
        </h1>
        <Meta movie={movie} genres={entry?.genres ?? movie.genres} />
        <p>{movie.overview}</p>
        <div className="actions">
          {movie.trailer && <a className="action primary" href={'https://www.youtube.com/watch?v=' + movie.trailer}
            target="_blank" rel="noreferrer"><Play size={17} fill="currentColor" />Watch trailer</a>}
          <SaveButton movie={movie} library={library} compact />
          <MovieLink movie={movie} open={open} className="round" aria-label="More Info" title="More info"><Info /></MovieLink>
          <button className="round rate" disabled={library.busy} onClick={() => open(movie, true)}
            aria-label={entry ? 'Edit journal entry' : 'Rate & review'} title={entry ? 'Edit journal entry' : 'Rate & review'}>
            <Star fill={entry?.rating ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
      <button className="expand round" onClick={() => setCinema(true)} title="Cinema mode (F)" aria-label="Cinema mode"><Maximize /></button>
      <div className="filmstrip">
        <button className="round" aria-label="Previous spotlight" onClick={() => step(-1)}><ChevronLeft /></button>
        {films.map((film, i) =>
          <button className="still" key={film.id} onClick={() => setIndex(i)} aria-label={'Show ' + film.title}
            title={film.title} aria-current={index === i ? 'true' : undefined}>
            <img src={backdrop(film.imdbId)} alt="" />
          </button>
        )}
        <button className="round" aria-label="Next spotlight" onClick={() => step(1)}><ChevronRight /></button>
      </div>
      {cinema && <Modal close={() => setCinema(false)}>
        <h2 id="dialog-title" className="sr-only">{movie.title}</h2>
        <img className="cinema" alt={movie.title} src={backdrop(movie.imdbId)} />
      </Modal>}
    </section>
  )
}

export const shortcuts = [
  ['Action', Swords], ['Science Fiction', Orbit], ['Comedy', Laugh],
  ['Drama', Drama], ['Horror', Ghost], ['Romance', Heart],
  ['Thriller', ScanEye], ['Adventure', Compass], ['Fantasy', WandSparkles],
]

export function GenreBar({ browse }) {
  return (
    <div className="genre-bar" role="group" aria-label="Browse by genre">
      {shortcuts.map(([genre, Icon]) =>
        <button key={genre} onClick={() => browse(genre)}>
          <Icon size={17} color={genreColor(genre)} />{genreName(genre)}
        </button>
      )}
      <button onClick={() => browse('')}>All genres <ChevronRight size={15} /></button>
    </div>
  )
}

export function Poster({ movie }) {
  const [failed, setFailed] = useState(false)
  const { imdbId, title } = movie
  if (!imdbId || failed) {
    return <span className="placeholder"><Film size={28} />{title}</span>
  }
  const src = posters['./posters/' + imdbId + '.webp'] ?? 'https://images.metahub.space/poster/small/' + imdbId + '/img'
  return <img src={src} loading="lazy" alt="" onError={() => setFailed(true)} />
}

export function Grid({ movies, open, library, shelf, ranked, row, preferred }) {
  return (
    <ul ref={row} className={shelf ? 'grid shelf' : 'grid'}>
      {movies.map((movie, index) => {
        const entry = library.journal[movie.id]
        const status = library.entries[movie.id]
        const watched = status === 'watched'
        const language = preferred?.includes(movie.language) ? languageName(movie.language) : ''
        const name = movie.title + (movie.year ? ' (' + movie.year + ')' : '')
        const label = watched ? 'Remove from Watched' : status ? 'Remove from Watchlist' : 'Add to Watchlist'
        return (
          <li key={movie.id}>
            <MovieLink className="card" movie={movie} open={open} aria-label={'Details for ' + name + (language ? ', ' + language : '') + (entry?.rating ? ', your rating ' + stars(entry.rating) + ' out of 5' : '')}>
              <span className="poster">
                <Poster movie={movie} />
                {ranked && <span className="rank">{index + 1}</span>}
                {(entry?.rating || entry?.review) && <span className="my-badge">
                  {entry.rating && <><Star size={13} fill="currentColor" />{stars(entry.rating)}/5</>}
                  {entry.review && <MessageSquareText size={14} />}
                </span>}
              </span>
              <b>{movie.title}</b>
              <span className="sub">
                <span className="card-year">{[movie.year, language].filter(Boolean).join(' · ')}</span>
                <Rating movie={movie} />
              </span>
            </MovieLink>
            <button className="round save" disabled={library.busy} aria-label={label + ' — ' + name}
              aria-pressed={!!status} title={label} onClick={() => library.toggle(movie, status || 'watchlist')}>
              {watched ? <CircleCheck /> : <Bookmark fill={status ? 'currentColor' : 'none'} />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function Modal({ close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}
      onClick={(e) => { if (e.target === ref.current) close() }}>
      <div className="modal-body">
        <button className="round close" aria-label="Close" onClick={close}><X /></button>
        {children}
      </div>
    </dialog>
  )
}

export function EmptyJournal({ picks }) {
  return (
    <>
      <div className="journal-art" aria-hidden="true">
        {picks.slice(0, 3).map(movie =>
          <span className="poster" key={movie.id}><Poster movie={movie} /></span>
        )}
      </div>
      <h2>What did you think?</h2>
      <p>Rate a movie or write a review to start your journal.</p>
    </>
  )
}

export function Journal({ movies, library, open }) {
  return (
    <ul className="journal">
      {movies.map((movie) => {
        const entry = library.journal[movie.id]
        return (
          <li key={movie.id}>
            <MovieLink className="journal-card" movie={movie} open={open} aria-label={'Details for ' + movie.title}>
              <span className="poster"><Poster movie={movie} /></span>
              <span className="journal-copy">
                <span className="entry-info">
                  <MyRating rating={entry.rating} />
                  {entry.public && <span>Public</span>}
                  {new Date(entry.updatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                </span>
                <b>{movie.title}</b>
                <span className="genre-list">{[movie.year, ...(entry.genres ?? movie.genres)].filter(Boolean).join(' · ')}</span>
                {entry.review && <span className="review-text">{entry.review}</span>}
              </span>
            </MovieLink>
            <button className="round" onClick={() => open(movie, true)} aria-label={'Edit entry for ' + movie.title}>
              <Pencil />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function JournalEditor({ movie, library, close }) {
  const entry = library.journal[movie.id]
  return (
    <Modal close={close}>
      <div className="editor-title">
        <div className="poster"><Poster movie={movie} /></div>
        <div>
          <div className="eyebrow">{entry ? 'Edit journal entry' : 'Rate & review'}</div>
          <h2 id="dialog-title">{movie.title}</h2>
          <Meta movie={movie} genres={[]} />
        </div>
      </div>
      {library.error && <p role="alert">{library.error}</p>}
      <ReviewForm account={library.account} busy={library.busy} movie={movie} entry={entry}
        cancel={close} save={async (draft) => {
          if (await library.write(movie, draft)) close()
        }} />
    </Modal>
  )
}
