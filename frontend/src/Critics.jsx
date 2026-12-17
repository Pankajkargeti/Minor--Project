import { useState } from 'react'
import { useShelf } from './hooks'
import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, MessagesSquare, PencilLine } from 'lucide-react'
import { MovieLink, Poster } from './Movies'
import critics from './critics.json'

function Source({ review }) {
  return <a className="critic-source" href={review.url} target="_blank" rel="noreferrer"
    aria-label={'Read the full review on ' + review.source}>
    {review.source}<ArrowUpRight size={16} />
  </a>
}

export function CriticShelf({ movie }) {
  const reviews = critics[movie.imdbId]
  const { row, edges, move } = useShelf(reviews)
  if (!reviews) return null
  return <section className="critic-shelf" aria-label="Critic reviews">
    <div className="critic-bar">
      <h3><BookOpen size={17} />Critic summaries</h3>
      <button className="round" aria-label="Previous critic review" disabled={edges.start}
        onClick={() => move(-1)}><ChevronLeft /></button>
      <button className="round" aria-label="Next critic review" disabled={edges.end}
        onClick={() => move(1)}><ChevronRight /></button>
    </div>
    <ul ref={row} className="critic-row">
      {reviews.map(review => <li key={review.url}>
        <Source review={review} />
        <p>{review.summary}</p>
      </li>)}
    </ul>
  </section>
}

export function ReadingList({ catalog, open, write }) {
  const [limit, setLimit] = useState(4)
  const films = Object.keys(critics).map(id => catalog.find(movie => movie.imdbId === id)).filter(Boolean)
  return <div className="reading-list">
    <div className="first-post">
      <MessagesSquare size={22} />
      <p>No member reviews yet. <button onClick={() => write()}>Write the first one</button></p>
    </div>
    {films.length > 0 && <>
      <h3><BookOpen size={17} />Critic summaries</h3>
      {films.slice(0, limit).map((movie, i) => {
        const reviews = critics[movie.imdbId]
        const review = reviews[i % reviews.length]
        return <article key={movie.id} className="social-card">
          <MovieLink movie={movie} open={open}>
            <span className="poster"><Poster movie={movie} /></span>
            <strong>{movie.title}<small>{movie.year}</small></strong>
          </MovieLink>
          <p>{review.summary}</p>
          <div><Source review={review} />
            <button aria-label={'Review ' + movie.title} onClick={() => write(movie)}><PencilLine size={16} />Review</button>
          </div>
        </article>
      })}
      {limit < films.length && <button className="action glass" onClick={() => setLimit(limit + 4)}>More films</button>}
    </>}
  </div>
}
