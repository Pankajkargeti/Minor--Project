import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, CircleCheck, Eye, Clapperboard, Film, MessageCircle, Pencil, PencilLine, Play, Star } from 'lucide-react'
import { stars } from './library'
import { AudienceStars, MyRating, RatingCount } from './Stars'
import { languageName } from './recommendations'
import { genreName } from './genres'
import { CriticShelf } from './Critics'
import { Reviews } from './Community'
import GenreMix from './GenreMix'
import { useApi } from './hooks'
import { backdrop, duration, Grid, MovieLink, Poster, SaveButton } from './Movies'

function AudienceRating({ movie }) {
  if (!movie.rating) return null
  const score = stars(movie.rating).toFixed(1)
  return (
    <div className="audience">
      <AudienceStars rating={movie.rating} />
      <strong aria-label={`Audience rating ${score} out of 5`}>{score}</strong>
      <RatingCount votes={movie.votes} />
    </div>
  )
}

function Synopsis({ text }) {
  const [expanded, setExpanded] = useState(false)
  const long = text.length > 245
  const preview = text.slice(0, 225).replace(/\s+\S*$/, '')
  return (
    <p>{long && !expanded ? preview + '…' : text}
      {long && <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show less' : 'Read more'}
      </button>}
    </p>
  )
}

function Credits({ movie }) {
  const facts = [
    ['Director', movie.director?.join(', ')],
    ['Cast', movie.cast?.join(', ')],
    ['Writers', movie.writer?.join(', ')],
    ['Released', movie.release_date && new Date(movie.release_date).toLocaleDateString(undefined,
      { dateStyle: 'long', timeZone: 'UTC' })],
    ['Original language', languageName(movie.language)],
    ['Country', movie.country],
    ['Awards', movie.awards],
  ].filter(([, value]) => value)
  if (!facts.length) return null
  return (
    <section className="facts">
      <h2>Film details</h2>
      <dl className="credits">
        {facts.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
  )
}

function DirectorTimeline({ films, movie, open }) {
  const row = useRef(null)
  useLayoutEffect(() => {
    const current = row.current.querySelector('[aria-current]')
    if (current) row.current.scrollLeft = current.offsetLeft - (row.current.clientWidth - current.offsetWidth) / 2
  }, [films])
  return (
    <section className="collection">
      <div className="heading"><h2><Film size={25} />Director timeline</h2></div>
      <ol className="timeline" ref={row}>
        {films.map(film => {
          const card = <>
            <time>{film.year}</time>
            <span className="poster"><Poster movie={film} /></span>
            <b>{film.title}</b>
          </>
          return (
            <li key={film.id}>
              {film.id === movie.id ? <span aria-current="page">{card}</span> :
                <MovieLink movie={film} open={open}>{card}</MovieLink>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default function MoviePage({ id, film, library, backLabel, back, open, edit, browse, visit, signIn }) {
  const reviews = useRef(null)
  const path = 'films/' + encodeURIComponent(id)
  const { data, error, loading } = useApi(path)
  // Show offline credits and recommendations while a slow live lookup finishes.
  const local = useApi(loading && (film?.overview || typeof film?.id === 'number') ? path + '?local=1' : null, 250)
  const { similar = [], timeline = [], ...details } = data ?? local.data ?? film ?? {}
  // Preserve the catalog genres that led the viewer to this page.
  const movie = film?.genres?.length ? { ...details, genres: film.genres } : details
  const entry = library.journal[movie.id]
  const watched = library.entries[movie.id] === 'watched'
  const labels = entry?.genres ?? movie.genres ?? []
  const scene = backdrop(movie.imdbId)
  useEffect(() => {
    document.title = movie.title ? movie.title + ' · Movie Tracker' : 'Movie Tracker'
    return () => { document.title = 'Movie Tracker' }
  }, [movie.title])

  return (
    <article className="movie-page">
      {!movie.title && <button className="back" onClick={back}><ArrowLeft size={17} />{backLabel}</button>}
      {!movie.title ? (
        <div className="empty" role="status">
          {loading ? 'Loading movie…' : 'This movie couldn’t be found or is unavailable.'}
        </div>
      ) : (
        <>
          <section className="feature">
            <button className="back" onClick={back}><ArrowLeft size={17} />{backLabel}</button>
            {scene && <img className="scene" data-film={movie.imdbId} alt="" src={scene}
              onError={event => { event.currentTarget.hidden = true }} />}
            <div className="poster"><Poster movie={movie} /></div>
            <div className="feature-title">
              <h1>{movie.title}</h1>
              <div className="meta">
                {movie.year && <span>{movie.year}</span>}
                {!!movie.runtime && <span>{duration(movie.runtime)}</span>}
                {!!labels.length && <span className="film-genres">{labels.map(genreName).join(', ')}</span>}
              </div>
            </div>
            <div className="feature-copy">
              <div className="audience-row">
                <AudienceRating movie={movie} />
                {movie.trailer && (
                  <a className="trailer" href={'https://www.youtube.com/watch?v=' + movie.trailer}
                    target="_blank" rel="noreferrer" aria-label="Watch trailer"><span><Play size={13} fill="currentColor" /></span>Trailer</a>
                )}
                <button className="jump-reviews" onClick={() => reviews.current?.scrollIntoView()}>
                  <MessageCircle size={16} />Reviews
                </button>
              </div>
              <Synopsis text={movie.overview || (loading ? 'Loading synopsis…' : 'No synopsis available.')} />
              {error && <p role="status">Live details are unavailable.</p>}
              <div className="actions">
                <SaveButton library={library} movie={movie} />
                <button className="action glass" disabled={library.busy} aria-pressed={watched}
                  aria-label={watched ? 'Remove from Watched' : 'Mark as Watched'} onClick={() => library.toggle(movie, 'watched')}>
                  {watched ? <CircleCheck size={19} /> : <Eye size={19} />}Watched
                </button>
                <button className="action glass rate" disabled={library.busy} onClick={() => edit(movie)}>
                  {entry ? <Pencil size={17} /> : <Star size={18} />}{entry ? 'Edit entry' : 'Rate & review'}
                </button>
              </div>
            </div>
          </section>
          <div className="film-info">
            <Credits movie={movie} />
            {labels.length > 0 && <GenreMix genres={labels} similar={similar} browse={browse} />}
          </div>
          {entry && !entry.public && <div className="my-entry">
            <div className="entry-info"><span className="eyebrow">My journal</span><MyRating rating={entry.rating} /></div>
            {entry.review && <p className="review-text">{entry.review}</p>}
            {!entry.review && !entry.rating && <p>{entry.genres?.join(', ') || 'No genres'}</p>}
          </div>}
          <section ref={reviews} className="collection film-reviews">
            <div className="heading">
              <h2>Reviews</h2>
              {!library.unavailable && <button disabled={library.busy} onClick={signIn ?? (() => edit(movie))}>
                <PencilLine size={16} />
                {entry?.public ? 'Edit review' : entry?.review && library.account ? 'Edit & share' : 'Write a review'}
              </button>}
            </div>
            {!library.loading && !library.unavailable && <Reviews film signIn={signIn} query={'movie=' + movie.id}
              visit={visit} open={open} library={library} revision={entry?.updatedAt}>
              <div className="first-post">
                <MessageCircle size={22} />
                <p>Which scene stayed with you? <button onClick={signIn ?? (() => edit(movie))}>Be the first to review</button></p>
              </div>
            </Reviews>}
            {library.unavailable && <p className="social-muted">Member reviews are unavailable.</p>}
            <CriticShelf movie={movie} />
          </section>
          <section className="collection">
            <div className="heading"><h2><Clapperboard size={25} />More like this</h2></div>
            {similar.length ? <Grid movies={similar} open={open} library={library} /> :
              <p role="status">{loading ? 'Finding similar movies…' : 'No similar movies available.'}</p>}
          </section>
          {timeline.length > 0 && <DirectorTimeline films={timeline} movie={movie} open={open} />}
        </>
      )}
    </article>
  )
}
