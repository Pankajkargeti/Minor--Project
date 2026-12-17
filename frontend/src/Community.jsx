import { useMemo, useRef, useState } from 'react'
import { Check, ChevronUp, EyeOff, Heart, MessageCircle, Pencil, Send, Star, Trash2, UserPlus } from 'lucide-react'
import { social } from './libraryApi'
import { stars } from './library'
import { MovieLink, Poster } from './Movies'
import { useAction, useSocial } from './socialHooks'

export function Follow({ person, refresh, signIn }) {
  const { busy, run, error } = useAction()
  return <div>
    <button className="follow-btn" aria-pressed={person.followed} disabled={busy}
      title={person.followed ? 'Unfollow @' + person.username : 'Follow @' + person.username}
      onClick={signIn ?? (() => run(async () => {
        await social('people/' + person.username, { follow: !person.followed }, 'PUT')
        refresh()
      }))}>
      {person.followed ? <><Check size={15} />Following</> : <><UserPlus size={15} />Follow</>}
    </button>
    {error && <small role="alert">{error}</small>}
  </div>
}

function ProfileLink({ username, visit, ...props }) {
  return <a {...props} href={'/?social=@' + username} onClick={event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    visit('@' + username)
  }} />
}

export function Identity({ person, visit, date }) {
  return <ProfileLink className="fan" username={person.username} visit={visit}>
    <img alt="" src={person.avatar} />
    <span><strong>{person.name}</strong><small>@{person.username}{date && <> · <time>{date}</time></>}</small></span>
  </ProfileLink>
}

export function MessageForm({ submit, label, busy, comment = false }) {
  const [text, setText] = useState('')
  const [spoiler, setSpoiler] = useState(false)
  const input = useRef(null)
  function insert(emoji) {
    const field = input.current
    const next = text.slice(0, field.selectionStart) + emoji + text.slice(field.selectionEnd)
    if (next.length > 500) return
    const pos = field.selectionStart + emoji.length
    setText(next)
    field.focus()
    requestAnimationFrame(() => field.setSelectionRange(pos, pos))
  }
  return <form className="composer" onSubmit={event => {
    event.preventDefault()
    if (!busy && text.trim()) submit(text.trim(), () => { setText(''); setSpoiler(false) }, spoiler)
  }}>
    <textarea ref={input} required maxLength={500} rows={2} aria-label={label} placeholder={label + '…'} value={text}
      disabled={busy} onChange={e => setText(e.target.value)} onKeyDown={event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !matchMedia('(pointer: coarse)').matches) {
          event.preventDefault()
          event.currentTarget.form.requestSubmit()
        }
      }} />
    <div>
      {['🔥', '👏', '😂', '🥹'].map(icon => <button type="button" key={icon} disabled={busy} onClick={() => insert(icon)}>{icon}</button>)}
      {comment && <button type="button" className="spoiler-toggle" aria-label="Mark as spoiler" title="Mark as spoiler"
        aria-pressed={spoiler} disabled={busy} onClick={() => setSpoiler(!spoiler)}><EyeOff size={17} /><span>Spoiler</span></button>}
      <small aria-live="polite">{text.length >= 400 ? 500 - text.length : ''}</small>
      <button className="primary send-message" aria-label="Send" disabled={busy || !text.trim()}><Send size={17} /></button>
    </div>
  </form>
}

function PostText({ spoiler, children }) {
  const [shown, setShown] = useState(false)
  return <>
    {spoiler && <button className="spoiler-cover" aria-expanded={shown} onClick={() => setShown(!shown)}>
      <EyeOff size={16} />{shown ? 'Hide spoiler' : 'Reveal spoiler'}
    </button>}
    {(!spoiler || shown) && <p className="review-text">{children}</p>}
  </>
}

function Like({ item, comment, busy, react }) {
  const { liked, likes } = item
  const label = (liked ? 'Unlike ' : 'Like ') + (comment ? 'comment' : 'review')
  return <button className="like" aria-label={label} aria-pressed={liked} disabled={busy}
    title={label} onClick={() => react({ type: liked ? 'unlike' : 'like', commentId: comment ? item.id : undefined })}>
    <Heart size={comment ? 15 : 17} fill={liked ? 'currentColor' : 'none'} />{likes || 'Like'}
  </button>
}

export function Message({ message, visit, viewer, react, busy }) {
  const stamp = new Date(message.at)
  return <div className="social-message">
    <div className="message-byline">
      <ProfileLink username={message.user} visit={visit}>@{message.user}</ProfileLink>
      <time dateTime={stamp.toISOString()} title={stamp.toLocaleString()}>{stamp.toLocaleDateString([], {
        day: 'numeric', month: 'short', ...(!react && { hour: 'numeric', minute: '2-digit' }),
        year: stamp.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
      })}</time>
    </div>
    {react && <div className="message-actions">
      <Like item={message} comment busy={busy} react={react} />
      {message.user === viewer && <button aria-label="Delete comment" disabled={busy}
        onClick={() => react({ type: 'delete', id: message.id })}><Trash2 size={16} /></button>}
    </div>}
    <PostText spoiler={message.spoiler}>{message.text}</PostText>
  </div>
}

function Review({ item, visit, open, viewer, refresh, refreshPeople, film, signIn }) {
  const [expanded, setExpanded] = useState(false)
  const { busy, run, error } = useAction()
  const [visible, setVisible] = useState(4)
  const { movie, author, review, rating, replies } = item
  function react(body, done) {
    if (!viewer) return signIn()
    run(async () => {
      await social('reviews/' + item.id, body)
      done?.()
      refresh()
    })
  }
  const date = new Date(item.updatedAt).toLocaleDateString([], { dateStyle: 'medium' })
  return <article className="social-card review-post">
    <div className="social-row">
      <Identity person={author} visit={visit} date={film && !rating ? date : null} />
      {viewer !== author.username && <Follow person={author} refresh={refreshPeople ?? refresh} signIn={signIn} />}
      {!film && viewer === author.username && <button className="subtle" onClick={() => open(movie, true)}><Pencil size={14} />Edit</button>}
    </div>
    <div className="review-content">
      {(!film || rating) && <div className="post-title">
        {!film && <MovieLink className="poster" movie={movie} open={open} aria-label={'Open ' + movie.title}><Poster movie={movie} /></MovieLink>}
        <div>
          {!film && <MovieLink movie={movie} open={open}>{movie.title}</MovieLink>}
          <div className="post-meta">
            {rating && <span className="rating"><Star size={15} fill="currentColor" />{stars(rating)}/5</span>}
            <time>{date}</time>
          </div>
        </div>
      </div>}
      <PostText key={item.updatedAt} spoiler={item.spoiler}>{review}</PostText>
    </div>
    <div className="reactions">
      <Like item={item} busy={busy} react={react} />
      <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <MessageCircle size={17} />{replies.length ? replies.length + (replies.length === 1 ? ' comment' : ' comments') : 'Comment'}
        {expanded && <ChevronUp size={15} />}
      </button>
    </div>
    <div className="discussion" hidden={!expanded}>
      {replies.length > visible && <button className="subtle" onClick={() => setVisible(v => v + 8)}>
        Show earlier comments ({replies.length - visible})
      </button>}
      {expanded && replies.slice(-visible).map(msg => <Message key={msg.id} message={msg} visit={visit}
        viewer={viewer} react={react} busy={busy} />)}
      {replies.length >= 50 ? <p className="social-muted">This discussion is full.</p> :
        viewer ? <MessageForm comment label="Add a public comment" busy={busy}
          submit={(text, done, spoiler) => react({ type: 'reply', text, spoiler }, done)} />
        : <button className="subtle" onClick={signIn}>Sign in to comment</button>}
    </div>
    {error && <p role="alert">{error}</p>}
  </article>
}

export function Pager({ page, setPage, more }) {
  if (!page && !more) return null
  return <div className="social-pager">
    <button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
    <span>Page {page + 1}</span>
    <button disabled={!more} onClick={() => setPage(page + 1)}>Next</button>
  </div>
}

export function Reviews({ library, query = '', film, visit, signIn, open, revision, refresh, children }) {
  const limit = film ? 3 : 12
  const [page, setPage] = useState(0)
  const [version, setVersion] = useState(0)
  const changes = useMemo(() => ({ version, revision }), [version, revision])
  const { data, error } = useSocial('reviews?limit=' + limit + '&offset=' + page * limit + '&' + query, changes)
  if (error) return <p role="alert">{error}</p>
  if (!data) return <p role="status">Loading reviews…</p>
  if (!page && !data.reviews.length) return children
  return <div className="review-list">
    {data.reviews.map(item => <Review key={item.id} item={item} visit={visit} film={film} signIn={signIn}
      refreshPeople={refresh} refresh={() => setVersion(v => v + 1)} viewer={library.account?.username} open={open} />)}
    <Pager page={page} setPage={setPage} more={data.more} />
  </div>
}
