import { useRef, useState } from 'react'
import { ArrowUpRight, Bookmark, Camera, Check, Clock3, Eye, MessageSquareText, Pencil, Star, Upload } from 'lucide-react'
import { genreColor, genreName } from './genres'
import { stars } from './library'
import { duration, Modal, MovieLink, Poster } from './Movies'
import { avatars, covers, portrait, viewingStats } from './viewer'
import { RatingHistory } from './Stars'
import { FavoritePicker, TopFour } from './Favorites'

function TopEditor({ profile, setProfile, catalog, journal, cancel }) {
  const [ids, setIds] = useState(profile.top ?? [])
  const [error, setError] = useState(false)
  async function save() {
    const next = { ...profile, top: ids }
    try {
      await setProfile(next)
      cancel()
    } catch {
      setError(true)
    }
  }
  return <div className="profile-edit">
    <h2 id="dialog-title">Choose your Top 4</h2>
    <p>Pick in order. Remove a title to move it or make room for another.</p>
    <FavoritePicker catalog={catalog} journal={journal} ids={ids} change={setIds} />
    {error && <p role="alert">Couldn’t save favorites. Please try again.</p>}
    <div className="form-actions">
      <button onClick={cancel}>Cancel</button>
      <button className="action primary" onClick={save}><Check size={17} />Save Top 4</button>
    </div>
  </div>
}

function ProfileEditor({ profile, save, cancel, account }) {
  const [draft, setDraft] = useState(profile)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef(null)

  async function upload(file) {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      const avatar = await portrait(file)
      setDraft(current => ({ ...current, avatar }))
    } catch (err) {
      setError(err instanceof DOMException ? 'Couldn’t read this image. Try another photo.' : err.message)
    } finally {
      setBusy(false)
    }
  }

  async function submit(event) {
    event.preventDefault()
    const next = { ...draft, name: draft.name.trim() }
    try {
      setBusy(true)
      await save(next)
    } catch {
      setBusy(false)
      setError('Couldn’t save the profile. Please try again.')
    }
  }

  return (
    <form className="profile-edit" onSubmit={submit}>
      <h2 id="dialog-title">Edit profile</h2>
      <div className="identity">
        <img className="portrait" src={draft.avatar} alt="Profile preview" />
        <label>Display name
          <input value={draft.name} maxLength={32} required onChange={e => setDraft({ ...draft, name: e.target.value })} />
        </label>
      </div>
      <fieldset disabled={busy}>
        <legend>Profile picture</legend>
        <div className="avatar-options">
          {Object.entries(avatars).map(([label, src]) =>
            <button type="button" key={label} aria-pressed={draft.avatar === src}
              onClick={() => { setDraft({ ...draft, avatar: src }); setError('') }}>
              <img src={src} alt={label} />
            </button>
          )}
          <input type="file" hidden ref={input} accept="image/png,image/jpeg,image/webp"
            onChange={e => { upload(e.target.files[0]); e.target.value = '' }} />
          <button className="upload" type="button" onClick={() => input.current.click()} aria-label="Upload photo" title="Upload photo">
            <Upload size={19} />
          </button>
        </div>
      </fieldset>
      <fieldset>
        <legend>Cover</legend>
        <div className="cover-options">
          {Object.entries(covers).map(([label, src]) =>
            <button type="button" key={label} title={label} aria-pressed={draft.cover === src}
              onClick={() => setDraft({ ...draft, cover: src })}>
              <img src={src} alt={label} />
            </button>
          )}
        </div>
      </fieldset>
      <p className="profile-note">{account ? 'Your display name, picture and cover appear on your public profile.' : 'Your name, picture and cover stay in this browser.'}</p>
      {error && <p role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="subtle" onClick={cancel}>Cancel</button>
        <button className="action primary" disabled={!draft.name.trim() || busy}><Check size={17} />Save changes</button>
      </div>
    </form>
  )
}

function Insights({ stats, journal, go, open, account }) {
  const { watched, minutes, known, watchlist, reviews, topGenres, favorites } = stats
  const metrics = [
    [Eye, watched, 'Watched', 'watched'],
    [Clock3, duration(minutes) || (watched ? '—' : '0h'), 'Watch time'],
    [Bookmark, watchlist, 'Watchlist', 'watchlist'],
    [MessageSquareText, reviews, reviews === 1 ? 'Review' : 'Reviews', 'journal'],
  ]
  return (
    <div className="insights">
      <div className="metrics">
        {metrics.map(([Icon, value, label, view]) => {
          const content = <><Icon size={18} /><b>{value}</b>{label}</>
          return view ? <button key={view} onClick={() => view === 'journal' ? go(view, '', 'reviews') : go(view)}>{content}</button> :
            <div key={label}>{content}</div>
        })}
      </div>
      {known < watched && <p className="profile-note">Runtime available for {known} of {watched} watched films.</p>}
      <div className="breakdowns">
        {topGenres.length > 0 && <section className="genre-stats">
          <h3>Most watched genres</h3>
          {topGenres.map(([genre, count], index) =>
            <button key={genre} onClick={() => go('watched', genre)} style={{ '--part': genreColor(genre, index) }}>
              <span>{genreName(genre)}</span>
              <i><span style={{ width: count / watched * 100 + '%' }} /></i>
              {count}<ArrowUpRight size={14} />
            </button>
          )}
        </section>}
        <RatingHistory journal={journal} select={score => go('journal', '', score)} />
      </div>
      {favorites.length > 0 && <section className="favorites">
        <h3>Highest rated by you</h3>
        <div>
          {favorites.map(movie =>
            <MovieLink key={movie.id} movie={movie} open={open} title={movie.title}
              aria-label={movie.title + ', ' + stars(journal[movie.id].rating) + ' stars'}>
              <span className="poster"><Poster movie={movie} /></span>
              <span className="rating"><Star size={12} fill="currentColor" />{stars(journal[movie.id].rating)}</span>
            </MovieLink>
          )}
        </div>
      </section>}
      {!watched && <div className="start-tracking">
        <h3>What have you watched?</h3>
        <p>Mark a film as watched to see your watch time and top genres.</p>
        <button className="action glass" onClick={() => go(watchlist ? 'watchlist' : 'discover')}>
          {watchlist ? 'Open watchlist' : 'Discover movies'} <ArrowUpRight size={16} />
        </button>
      </div>}
      <p className="profile-note">{account ? 'Your library syncs across devices.' : 'Keep this browser’s cookies to access your library.'}</p>
    </div>
  )
}

export default function Profile({ visit, signIn, profile, setProfile, movies, catalog, library, go, open, close }) {
  const [editing, setEditing] = useState(false)
  const stats = viewingStats(movies, library)
  const range = [[stats.genres, 'genre'], [stats.languages, 'language'], [stats.decades, 'decade']]
    .filter(([number]) => number).map(([number, label]) => number + '\u00a0' + label + (number > 1 ? 's' : '')).join(' · ')

  return (
    <Modal close={close}>
      {editing === 'top' ? <TopEditor profile={profile} setProfile={setProfile} catalog={catalog}
        journal={library.journal} cancel={() => setEditing(false)} /> :
        editing ? <ProfileEditor profile={profile} account={library.account} cancel={() => setEditing(false)}
        save={async next => { await setProfile(next); setEditing(false) }} /> :
        <div className="viewer-profile">
          <div className="profile-cover" style={{ backgroundImage: `url("${profile.cover}")` }}>
            <button className="portrait" aria-label="Change profile picture" onClick={() => setEditing(true)}>
              <img src={profile.avatar} alt="" /><Camera size={16} />
            </button>
            <div>
              <h2 id="dialog-title">{profile.name}</h2>
              <p>{range || 'My viewing stats'}</p>
            </div>
            <button className="glass edit-profile" onClick={() => setEditing(true)} aria-label="Edit profile">
              <Pencil size={15} /><span>Edit profile</span>
            </button>
          </div>
          <button className="profile-social" onClick={() => { close(); library.account ? visit('@' + library.account.username) : signIn() }}>
            {library.account ? '@' + library.account.username + ' · View public profile' : 'Create account or sign in'} <ArrowUpRight size={16} />
          </button>
          <TopFour profile={profile} catalog={catalog} edit={() => setEditing('top')}
            open={movie => { close(); open(movie) }} />
          {library.loading ? <p role="status">Loading stats…</p> : library.unavailable ?
            <p role="status">Your library is unavailable. Try reloading the page.</p> :
            <Insights stats={stats} account={library.account} journal={library.journal}
              go={(...args) => { close(); go(...args) }} open={movie => { close(); open(movie) }} />}
        </div>}
    </Modal>
  )
}
