import { useId, useState } from 'react'
import { Star } from 'lucide-react'
import { stars } from './library'

const starPath = 'M12 1.2 Q12.9 1.2 13.4 2.3 L16 7.7 L22 8.6 Q24.5 9 22.6 11 L18.3 15.3 L19.3 21.3 Q19.7 23.8 17.4 22.6 L12 19.7 L6.6 22.6 Q4.3 23.8 4.7 21.3 L5.7 15.3 L1.4 11 Q-.5 9 2 8.6 L8 7.7 L10.6 2.3 Q11.1 1.2 12 1.2'

function StarRow({ score, children }) {
  const gold = useId()
  return [1, 2, 3, 4, 5].map(index => {
    const full = index * 2
    const fill = Math.min(100, Math.max(0, Math.round((score - full + 2) * 50)))
    return (
      <span className="star" key={index}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {index === 1 && <defs>
            <linearGradient id={gold} x2="0" y2="1">
              <stop stopColor="#fff2a0" /><stop offset=".44" stopColor="#ffcb4a" /><stop offset="1" stopColor="#ff872f" />
            </linearGradient>
          </defs>}
          <path d={starPath} fill="currentColor" />
          {fill > 0 && <path d={starPath} fill={`url(#${gold})`} style={{ clipPath: `inset(0 ${100 - fill}% 0 0)` }} />}
        </svg>
        {children?.(full)}
      </span>
    )
  })
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

export function RatingCount({ votes }) {
  if (!(votes > 0)) return null
  const total = votes.toLocaleString() + (votes === 1 ? ' rating' : ' ratings')
  return <small className="rating-count" title={total}>
    <span aria-hidden="true">({compact.format(votes)})</span>
    <span className="sr-only">{total}</span>
  </small>
}

export function AudienceStars({ rating }) {
  return <span className="audience-stars" aria-hidden="true"><StarRow score={stars(rating) * 2} /></span>
}

export function MyRating({ rating }) {
  if (!rating) return null
  return (
    <span className="my-rating" aria-label={'Your rating ' + stars(rating) + ' out of 5'}>
      <span aria-hidden="true"><StarRow score={rating} /></span>
      {stars(rating)}/5
    </span>
  )
}

const reactions = ['Skip it', 'Poor', 'Disappointing', 'Below average', 'Mixed', 'Good', 'Worth a watch', 'Loved it', 'Outstanding', 'Masterpiece']

export function StarPicker({ rating, setRating, audience }) {
  const [preview, setPreview] = useState(null)
  const score = preview ?? rating
  const difference = audience && score ? Math.round((stars(score) - stars(audience)) * 10) / 10 : null
  return (
    <div>
      <div className="field-title">
        <span id="rating-label">Your rating</span>
        {rating && <button type="button" className="subtle" onClick={() => setRating(null)}>Clear rating</button>}
        <span className="score"><b>{stars(score) ?? '–'}</b> / 5</span>
      </div>
      <div className="stars" role="radiogroup" aria-labelledby="rating-label"
        onPointerLeave={() => setPreview(null)} onKeyDown={() => setPreview(null)}>
        <StarRow score={score}>
          {full => [full - 1, full].map(value =>
            <input key={value} type="radio" name="rating" aria-label={stars(value) + ' out of 5'}
              value={stars(value)} checked={rating === value} onChange={() => setRating(value)}
              onPointerEnter={event => { if (event.pointerType === 'mouse') setPreview(value) }} />
          )}
        </StarRow>
        <span className="reaction">{score ? reactions[score - 1] : 'Half stars welcome'}</span>
      </div>
      <div className="comparison">
        <div className="score-line" aria-hidden="true">
          <div style={{ width: (score || 0) * 10 + '%' }} />
          {!!audience && <i style={{ left: stars(audience) * 20 + '%' }} />}
        </div>
        <span>{difference == null ? 'Use the left half of a star for ½' :
          difference === 0 ? 'Matches the audience' : Math.abs(difference) + (difference > 0 ? ' above' : ' below') + ' the audience'}</span>
      </div>
    </div>
  )
}

export function RatingHistory({ journal, select }) {
  const ratings = Object.values(journal).map(item => item.rating).filter(Boolean)
  if (!ratings.length) return null
  const bins = Array(10).fill(0)
  for (const value of ratings) bins[value - 1]++
  const peak = Math.max(...bins)
  const mean = ratings.reduce((sum, value) => sum + value, 0) / ratings.length / 2
  return (
    <section className="history" aria-label="Personal ratings">
      <div className="heading">
        <strong>{ratings.length} {ratings.length === 1 ? 'rating' : 'ratings'}</strong>
        <span className="rating"><Star size={15} fill="currentColor" />{mean.toFixed(1)} average</span>
      </div>
      <ol>
        {bins.map((count, index) => {
          const score = stars(index + 1)
          const label = score + (score === 1 ? ' star' : ' stars') + ', ' + count + (count === 1 ? ' film' : ' films')
          return <li key={score}>
            <button disabled={!count} aria-label={label} title={label} onClick={() => select(String(index + 1))}>
              {count || ''}
              <i style={{ height: 3 + 62 * count / peak }} />
              <span>{score}</span>
            </button>
          </li>
        })}
      </ol>
    </section>
  )
}
