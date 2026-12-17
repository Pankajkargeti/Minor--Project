import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronLeft, Clock3, Heart, LockKeyhole, Plus, UsersRound, X } from 'lucide-react'
import { CopyLink, FavoritePicker, favoriteMovies } from './Favorites'
import { Meta, MovieLink, Poster, SaveButton } from './Movies'
import { useApi } from './hooks'
import { requestNight } from './libraryApi'

const lastRoom = 'movie-tracker.last-room'

function Setup({ profile, catalog, library, enter, room, send, busy, error }) {
  const [mode, setMode] = useState(room ? 'join' : 'welcome')
  const [name, setName] = useState(profile.name)
  const [ids, setIds] = useState(() => favoriteMovies(profile.top, catalog).map(m => m.id))
  const [invite, setInvite] = useState('')
  const [recent] = useState(() => {
    try { return sessionStorage.getItem(lastRoom) } catch { return null }
  })

  const setup = useRef(null)
  useEffect(() => {
    setup.current?.scrollIntoView({ block: 'start' })
  }, [mode])

  if (mode === 'welcome') return <>
    <div className="night-intro">
      <div className="eyebrow"><UsersRound size={18} />2–8 people · No account needed</div>
      <h1>Pick a movie <em>together.</em></h1>
      <div className="actions">
        <button className="action primary" onClick={() => setMode('create')}><Plus size={18} />Start a room</button>
        <button className="action glass" onClick={() => setMode('code')}>Join with a code<ArrowRight size={16} /></button>
      </div>
      {recent && <button className="back" onClick={() => enter(recent)}>Resume room {recent} <ArrowRight size={15} /></button>}
    </div>
    <ol className="night-steps">
      <li><strong>Pick your favorites</strong>Choose 1–4 movies you like to help us find suggestions.</li>
      <li><strong>Invite friends</strong>Share your room link or code. Friends add their picks on their own devices.</li>
      <li><strong>Vote privately</strong>Vote on up to five suggestions. One pass rules a movie out. The remaining film with the most “Love it” votes wins.</li>
    </ol>
  </>

  const code = (invite.match(/[?&]night=([^&#]+)/)?.[1] ?? invite).trim().toUpperCase()
  const valid = /^[A-F0-9]{10}$/.test(code)
  const full = room && (room.phase !== 'lobby' || room.count >= 8)
  return <div className="night-setup" ref={setup}>
    <button className="back" onClick={() => room ? enter('') : setMode('welcome')}><ArrowLeft size={16} />Movie Night</button>
    {mode === 'code' ? <form className="night-panel join-code" onSubmit={event => {
      event.preventDefault()
      if (valid) enter(code)
    }}>
      <h1>Join a room</h1>
      <label className="night-name">Room code or invite link
        <input required autoFocus value={invite} maxLength={512} autoComplete="off" spellCheck={false}
          onChange={e => setInvite(e.target.value)} placeholder="Paste your invite here" />
      </label>
      <p className="night-note">Ask the host for the 10-character code or link. Rooms last 24 hours.</p>
      <button className="action primary" disabled={!valid}>Continue <ArrowRight size={17} /></button>
    </form> : <section className="night-panel">
      <h1>{room ? 'Join room ' + room.code : 'Start a room'}</h1>
      {full ? <p role="status">{room.count >= 8 ? 'This room already has 8 people.' :
        'Voting has started. Ask the host to reopen the room.'}</p> : <>
        <p>{room ? 'Add your favorites to the group’s picks.' : 'Choose your favorites, then share the invite with friends.'}</p>
        <label className="night-name">Display name
          <input maxLength={32} value={name} onChange={e => setName(e.target.value)} />
        </label>
        <h3>Choose 1–4 favorites</h3>
        <FavoritePicker ids={ids} change={setIds} catalog={catalog} journal={library.journal} />
        <p className="night-note">Friends see your name and picks. Your library stays private.</p>
        {error && <p role="alert">{error}</p>}
        <button className="action primary" disabled={busy || !ids.length || !name.trim()} onClick={() =>
          send({ ...(room && { type: 'join' }), name: name.trim(), favorites: ids })}>
          {room ? 'Join room' : 'Create room'} <ArrowRight size={17} />
        </button>
      </>}
    </section>}
  </div>
}

function Roster({ room, catalog, send, busy }) {
  return <section className="roster night-panel">
    <div className="heading"><h2><UsersRound size={19} />Players</h2><span>{room.count} / 8</span></div>
    {room.members.map(({ name, favorites, ready }, i) => <div className="player" key={i}>
      <div>
        <strong>{name}</strong>
        {!i && <small>Host</small>}{i === room.me && <small>You</small>}
        {room.phase === 'lobby' && room.me === 0 && i > 0 &&
          <button aria-label={'Remove ' + name} onClick={() => send({ type: 'remove', index: i })} disabled={busy}><X size={16} /></button>}
        {ready && <small><Check size={14} />Voted</small>}
      </div>
      <div>{favoriteMovies(favorites, catalog).map(movie =>
        <span className="poster" key={movie.id} title={movie.title} aria-label={movie.title}><Poster movie={movie} /></span>)}</div>
    </div>)}
  </section>
}

function StartRound({ room, send, busy }) {
  const [minutes, setMinutes] = useState(room.minutes)
  const waiting = room.count < 2
  if (room.me !== 0) return <p role="status">{room.phase === 'lobby' ?
    'Voting opens here when the host starts it.' : 'The host can start another round with new suggestions.'}</p>
  return <div className="start-round">
    <label><Clock3 size={17} />Max runtime
      <select value={minutes} aria-label="Max runtime" onChange={e => setMinutes(Number(e.target.value))}>
        <option value="0">Any length</option>
        {[90, 120, 150].map(n => <option key={n} value={n}>{n} minutes</option>)}
      </select>
    </label>
    <button className="action primary" disabled={busy || waiting} onClick={() => send({ type: 'start', minutes })}>
      {room.round ? 'Vote on new movies' : 'Start voting'} <ArrowRight size={17} />
    </button>
  </div>
}

function Ballot({ room, byId, send, busy }) {
  const [index, setIndex] = useState(0)
  const [votes, setVotes] = useState([])
  const [review, setReview] = useState(false)
  const panel = useRef(null)
  useEffect(() => {
    if (panel.current?.getBoundingClientRect().top < 0) panel.current.scrollIntoView({ block: 'start' })
  }, [review, index])
  const film = room.films[index]
  const movie = byId.get(film.id)
  const details = useApi(review ? null : 'films/' + film.id + '?local=1')
  const voted = room.members.filter(m => m.ready).length
  const total = room.films.length
  function pick(value) {
    const next = [...votes]
    next[index] = value
    setVotes(next)
    if (next.length === total) setReview(true)
    else setIndex(index + 1)
  }
  const options = [['pass', 'Pass', X], ['yes', 'I’d watch', Check], ['love', 'Love it', Heart]]
  if (room.members[room.me].ready) return <>
    <div className="eyebrow"><LockKeyhole size={17} />Ballot submitted</div>
    <h2>{voted} of {room.count} have voted</h2>
    <p role="status">The group’s pick will appear here when everyone finishes.</p>
  </>
  if (review) return <div ref={panel} className="vote-review">
    <h2>Review your votes</h2>
    <p>Select a movie to change your vote before submitting.</p>
    {room.films.map(({ id }, i) => <button key={id} disabled={busy} onClick={() => {
      setIndex(i)
      setReview(false)
    }}>
      {byId.get(id).title}<strong>{options.find(([key]) => key === votes[i])[1]}</strong>
    </button>)}
    <button className="action primary" disabled={busy} onClick={() => send({ type: 'vote', round: room.round, votes })}>
      Submit votes <ArrowRight size={16} />
    </button>
  </div>
  return <>
    <div className="eyebrow" ref={panel}><LockKeyhole size={16} />Private vote · {index + 1} of {total}</div>
    <div className="ballot-progress">{room.films.map((f, i) =>
      <button key={f.id} aria-label={'Review film ' + (i + 1)} aria-current={i === index ? 'step' : undefined}
        disabled={i > votes.length} data-voted={!!votes[i]} onClick={() => setIndex(i)} />)}</div>
    <div className="night-film" key={film.id} aria-live="polite">
      <div className="poster"><Poster movie={movie} /></div>
      <div><h2>{movie.title}</h2><Meta movie={movie} /></div>
      <p>{details.data?.overview || movie.overview || (details.loading ? 'Loading synopsis…' : 'No synopsis available.')}</p>
    </div>
    <div className="ballot-buttons">
      {options.map(([key, label, Icon]) =>
        <button key={key} aria-pressed={votes[index] === key} onClick={() => pick(key)} disabled={busy}>
          <Icon size={18} />{label}
        </button>)}
    </div>
    <div className="ballot-footer">
      <button disabled={!index || busy} onClick={() => setIndex(index - 1)}><ChevronLeft size={16} />Back</button>
      {votes.length === total ?
        <button className="action glass" onClick={() => setReview(true)}>Review votes</button> :
        <span>Pass rules it out. Love it counts as a top pick.</span>}
    </div>
  </>
}

function Results({ room, byId, library, open }) {
  const [winner, ...others] = room.results
  if (!winner) return <div role="status">
    <h2>No unanimous pick this round</h2>
    <p>Every film got at least one pass. Try a new set without repeating any of these titles.</p>
  </div>
  const movie = byId.get(winner.id)
  const film = room.films.find(f => f.id === movie.id)
  return <div className="night-results">
    <div className="eyebrow"><Check size={19} />{room.count} of {room.count} would watch</div>
    <div className="night-film">
      <MovieLink className="poster" movie={movie} open={open} aria-label={movie.title}><Poster movie={movie} /></MovieLink>
      <div>
        <h2><MovieLink movie={movie} open={open}>{movie.title}</MovieLink></h2>
        <Meta movie={movie} />
        <p><Heart size={15} /> {winner.loves} loved it · No passes</p>
      </div>
      <div className="actions">
        <MovieLink movie={movie} open={open} className="action primary">More info</MovieLink>
        {library.entries[movie.id] === 'watched' ? <span>Watched</span> : <SaveButton movie={movie} library={library} compact />}
      </div>
    </div>
    <h3>How your favorites connect</h3>
    {film.links.map((link, i) => link && <div className="match-line" key={i}>
      <span>{room.members[i].name} · {byId.get(link.id)?.title}</span>
      <strong>{link.reasons.join(' · ')}</strong>
    </div>)}
    {!!others.length && <>
      <h3>Also unanimous</h3>
      {others.map(other => <MovieLink key={other.id} movie={byId.get(other.id)} open={open} className="match-line">
        {byId.get(other.id).title} <span><Heart size={14} />{other.loves}</span>
      </MovieLink>)}
    </>}
  </div>
}

export default function MovieNight({ code, profile, catalog, library, loading, go, enter, open }) {
  const [room, setRoom] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState('')
  const active = useRef(true)
  const member = room && room.me >= 0
  const roomTitle = useRef(null)
  useEffect(() => {
    if (!member) return
    try { sessionStorage.setItem(lastRoom, code) } catch { /* The invite still works without storage. */ }
    roomTitle.current?.scrollIntoView({ block: 'start' })
  }, [member, code, room?.phase, room?.round])
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  useEffect(() => {
    if (!code || busy || loading || library.unavailable) return
    if (!/^[a-f0-9]{10}$/i.test(code)) {
      setOffline('Check the ten-character code on your invitation.')
      return
    }
    let stopped = false
    let timer
    async function poll() {
      try {
        const data = await requestNight(code)
        if (stopped) return
        setRoom(data)
        setOffline('')
      } catch (err) {
        if (stopped) return
        setOffline(err.message)
        if (err.status === 401 || err.status === 404) {
          setRoom(null)
          try {
            if (sessionStorage.getItem(lastRoom) === code) sessionStorage.removeItem(lastRoom)
          } catch { /* Storage unavailable. */ }
          return
        }
      }
      timer = setTimeout(poll, document.hidden ? 10000 : 2500)
    }
    poll()
    return () => { stopped = true; clearTimeout(timer) }
  }, [code, busy, loading, library.unavailable])

  async function send(body) {
    setError('')
    setBusy(true)
    try {
      const data = await requestNight(code, body)
      if (!active.current) return
      if (!code) enter(data.code)
      else setRoom(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (library.unavailable) return <p role="alert">Movie Night requires a library connection.</p>
  if (loading || (code && !room && !offline)) return <p role="status">Loading movie night…</p>
  const byId = new Map(catalog.map(movie => [movie.id, movie]))
  const lobby = room?.phase === 'lobby'
  const voting = room?.phase === 'voting'
  return <section className="night">
    {code && (!room || member) && <button className="back" onClick={() => go('night')}><ArrowLeft size={16} />Movie Night</button>}
    {(offline || (member && error)) && <p role="alert">{offline || error}</p>}
    {!member ? (!code || room) && <Setup {...{ profile, catalog, library, enter, room, send, busy, error }} /> :
      <div className="night-room">
        <div className="room-title" ref={roomTitle}>
          <div>
            <div className="eyebrow">{lobby ? 'Movie Night · Room open' : 'Movie Night · Round ' + room.round}</div>
            <h1>{lobby ? room.me === 0 ? 'Invite friends' : 'You’re in!' : voting ? 'Group vote' : 'Your results'}</h1>
          </div>
          {lobby && <div className="room-invite">
            <b>Code {room.code}</b>
            <CopyLink url={location.origin + '/?night=' + room.code} label="Copy invite link" />
          </div>}
        </div>
        <div className="room-content">
          <section className="night-panel">
            {lobby ? <>
              <h2 aria-live="polite">{room.count === 1 ? 'Waiting for a friend' : room.count + ' people ready'}</h2>
              <p>{room.count === 1 ? 'Send the invite link or code to at least one friend. They can join on another device or browser.' :
                room.me === 0 ? 'Start voting when everyone is here. New players can’t join during a vote.' :
                'You’ll each vote privately on up to five movies.'}</p>
              <p className="night-note">Rooms expire after 24 hours. We skip movies anyone has marked watched or rated.</p>
              <StartRound {...{ room, send, busy }} />
            </> : room.films.some(f => !byId.has(f.id)) ? <p role="alert">Reload to get the full movie catalog.</p> :
              voting ? <Ballot key={room.round} {...{ room, byId, send, busy }} /> :
              <><Results {...{ room, byId, library, open }} /><StartRound {...{ room, send, busy }} /></>}
            {!lobby && room.me === 0 && <button className="back" disabled={busy} onClick={() => send({ type: 'lobby' })}>
              <ArrowLeft size={15} />{voting ? 'Cancel voting and reopen room' : 'Reopen room for friends'}
            </button>}
          </section>
          <Roster {...{ room, catalog, send, busy }} />
        </div>
      </div>}
  </section>
}
