import { useEffect, useRef, useState } from 'react'
import {
  Bookmark, Check, ChevronLeft, ChevronRight, CircleCheck, CirclePlus, Film,
  Info, Play, Plus, Sparkles, Star, X,
} from 'lucide-react'
import { useApi } from './hooks'

const posters = import.meta.glob('./posters/*.webp', { query: '?url', import: 'default', eager: true })
const slides = ['tt15239678', 'tt0816692', 'tt1877830', 'tt9362722', 'tt15398776']

export function duration(minutes) {
  if (!minutes) return ''
  const hours = Math.floor(minutes / 60)
  return [hours && hours + 'h', minutes % 60 && minutes % 60 + 'm'].filter(Boolean).join(' ')
}

function Rating({ value }) {
  return value ? <span className="rating"><Star fill="currentColor" size={15} />{value.toFixed(1)}</span> : null
}

function Meta({ movie }) {
  const genres = movie.genres.slice(0, 2).map((g) => g === 'Science Fiction' ? 'Sci-Fi' : g)
  return (
    <div className="meta">
      <Rating value={movie.rating} />
      {[movie.year, duration(movie.runtime), genres.join(', ')].filter(Boolean).map((text) =>
        <span key={text}>{text}</span>
      )}
    </div>
  )
}

function SaveButton({ movie, library }) {
  const saved = library.entries[movie.id] === 'watchlist'
  const Icon = saved ? Check : Plus
  return (
    <button className="action primary" aria-pressed={saved} onClick={() => library.toggle(movie, 'watchlist')}>
      <Icon size={20} strokeWidth={2.4} />{saved ? 'In Watchlist' : 'Add to Watchlist'}
    </button>
  )
}

export function Spotlight({ picks, library, open }) {
  const [index, setIndex] = useState(0)
  const films = slides.map((id) => picks.find((m) => m.imdbId === id)).filter(Boolean)
  const movie = films[index]
  if (!movie) return null
  const step = (n) => setIndex((index + n + films.length) % films.length)
  return (
    <section className="hero" aria-label="Movie spotlight" aria-roledescription="carousel">
      <img className="scene" key={movie.id} data-film={movie.imdbId} alt=""
        src={'/spotlight/' + movie.imdbId + '.webp'} fetchPriority="high" />
      <div className="hero-copy" aria-live="polite">
        <div className="eyebrow"><Sparkles size={16} fill="currentColor" /> Spotlight</div>
        <h1 className={movie.title.length > 20 ? 'long' : ''}>{movie.title}</h1>
        <Meta movie={movie} />
        <p>{movie.overview}</p>
        <div className="actions">
          <SaveButton movie={movie} library={library} />
          <button className="action glass" onClick={() => open(movie)}><Info size={19} />More Info</button>
        </div>
      </div>
      <div className="indicators">
        {films.map((film, i) =>
          <button key={film.id} onClick={() => setIndex(i)} aria-label={'Show ' + film.title}
            aria-current={index === i ? 'true' : undefined} />
        )}
      </div>
      <div className="arrows">
        <button className="round" aria-label="Previous spotlight" onClick={() => step(-1)}><ChevronLeft /></button>
        <button className="round" aria-label="Next spotlight" onClick={() => step(1)}><ChevronRight /></button>
      </div>
    </section>
  )
}

function Poster({ movie }) {
  const [failed, setFailed] = useState(false)
  const { imdbId, title } = movie
  if (!imdbId || failed) {
    return <span className="placeholder"><Film size={28} />{title}</span>
  }
  const src = posters['./posters/' + imdbId + '.webp'] ?? 'https://images.metahub.space/poster/small/' + imdbId + '/img'
  return <img src={src} loading="lazy" alt="" onError={() => setFailed(true)} />
}

export function Grid({ movies, open, library, shelf }) {
  return (
    <ul className={shelf ? 'grid shelf' : 'grid'}>
      {movies.map((movie) => {
        const status = library.entries[movie.id]
        const watched = status === 'watched'
        const name = movie.title + (movie.year ? ' (' + movie.year + ')' : '')
        const label = watched ? 'Remove from Watched' : status ? 'Remove from Watchlist' : 'Add to Watchlist'
        return (
          <li key={movie.id}>
            <button className="card" onClick={() => open(movie)} aria-label={'Details for ' + name}>
              <span className="poster"><Poster movie={movie} /></span>
              <b>{movie.title}</b>
              <span className="sub">{movie.year}<Rating value={movie.rating} /></span>
            </button>
            <button className="round save" aria-label={label + ' — ' + name}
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

export function Details({ film, library, close }) {
  const { data, error, loading } = useApi('films/' + film.id)
  const movie = data ?? film
  const watched = library.entries[movie.id] === 'watched'
  return (
    <Modal close={close}>
      <div className="details">
        <div className="poster"><Poster movie={movie} /></div>
        <div>
          <h2 id="dialog-title">{movie.title}</h2>
          <Meta movie={movie} />
          <p>{movie.overview || (loading ? 'Loading synopsis…' : 'No synopsis available.')}</p>
          {!!movie.director?.length && <p><b>Director</b> {movie.director.join(', ')}</p>}
          {!!movie.cast?.length && <p><b>Cast</b> {movie.cast.join(', ')}</p>}
          {movie.trailer && (
            <a className="trailer" href={'https://www.youtube.com/watch?v=' + movie.trailer}
              target="_blank" rel="noreferrer"><Play size={15} fill="currentColor" />Watch trailer</a>
          )}
          {error && <p role="status">Live details are unavailable.</p>}
        </div>
      </div>
      <div className="actions">
        <SaveButton library={library} movie={movie} />
        <button className="action glass" aria-pressed={watched} onClick={() => library.toggle(movie, 'watched')}>
          {watched ? <CircleCheck size={19} /> : <CirclePlus size={19} />}
          {watched ? 'Watched' : 'Mark as Watched'}
        </button>
      </div>
    </Modal>
  )
}
