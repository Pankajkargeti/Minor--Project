import { useState } from 'react'
import { Check, EyeOff, Globe2, LockKeyhole, Trash2 } from 'lucide-react'
import { reviewLimit } from './library'
import { StarPicker } from './Stars'

export default function ReviewForm({ movie, entry, save, cancel, busy, account }) {
  const [rating, setRating] = useState(entry?.rating ?? null)
  const [review, setReview] = useState(entry?.review ?? '')
  // Never change the visibility of an existing note just because it was opened.
  const [spoiler, setSpoiler] = useState(!!entry?.spoiler)
  const [share, setShare] = useState(!entry?.review || !!entry.public)
  const publish = Boolean(account && share && review.trim())
  const [removing, setRemoving] = useState(false)

  return (
    <form className="review-form" onSubmit={(event) => {
      event.preventDefault()
      save({ rating, review, spoiler, public: publish, genres: entry?.genres ?? null })
    }}>
      <StarPicker audience={movie.rating} rating={rating} setRating={setRating} />
      <div>
        <label className="field-title" htmlFor="review">Your review
          <span className="counter">{review.length.toLocaleString()} / {reviewLimit.toLocaleString()}</span>
        </label>
        <textarea id="review" rows={4} value={review} maxLength={reviewLimit}
          placeholder="Which scene stayed with you?" onChange={(e) => setReview(e.target.value)} />
      </div>
      {account && review.trim() && <label className="publish-choice">
        <input type="checkbox" checked={spoiler} onChange={e => setSpoiler(e.target.checked)} />
        <EyeOff size={17} /> Contains spoilers
      </label>}
      {account && <label className="publish-choice">
        <input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} />
        <Globe2 size={17} /> Share this review and rating publicly as @{account.username}
      </label>}
      {account && !review.trim() && !entry?.public && <small className="rating-privacy">Star ratings without a review stay private.</small>}
      {entry?.public && !publish && <small>Saving this privately removes its likes and comments.</small>}
      {removing ? (
        <div className="form-actions">
          <span>Delete this journal entry?</span>
          <button type="button" className="subtle" onClick={() => setRemoving(false)}>Keep</button>
          <button type="button" className="action danger" disabled={busy}
            onClick={() => save({ rating: null, review: '', genres: null })}>Delete</button>
        </div>
      ) : (
        <div className="form-actions">
          {entry ? <button type="button" aria-label="Delete journal entry" title="Delete journal entry"
            className="delete" onClick={() => setRemoving(true)}><Trash2 size={18} /></button> :
            !account && <span className="privacy"><LockKeyhole size={14} />Private journal</span>}
          <button type="button" className="subtle" onClick={cancel}>Cancel</button>
          <button className="action primary" type="submit" disabled={busy || (!rating && !review.trim())}>
            <Check size={18} />{publish ? 'Publish review' : entry ? 'Save changes' : 'Save to journal'}
          </button>
        </div>
      )}
    </form>
  )
}
