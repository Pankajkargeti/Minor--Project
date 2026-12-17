import { useState } from 'react'
import { ArrowRight, ChevronRight, LogOut, MessageCircle, Plus, Search, UsersRound, X } from 'lucide-react'
import { CopyLink, favoriteMovies } from './Favorites'
import { Modal, MovieLink, Poster } from './Movies'
import { Message, MessageForm } from './Community'
import { social } from './libraryApi'
import { useAction, useSocial } from './socialHooks'

export function MoviePicker({ catalog, choose, close, title }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const films = catalog.filter(m => m.title.toLowerCase().includes(search)).sort((a, b) =>
    Number(b.title.toLowerCase().startsWith(search)) - Number(a.title.toLowerCase().startsWith(search)))
  return <Modal close={close}>
    <h2 id="dialog-title">{title}</h2>
    <div className="favorite-picker social-picker">
      <label><Search size={18} /><input autoFocus type="search" aria-label="Choose a movie" placeholder="Search the catalog"
        value={query} onChange={e => setQuery(e.target.value)} /></label>
      <div className="favorite-options">
        {films.slice(0, 40).map(movie => <button key={movie.id} onClick={() => choose(movie)}>
          <span className="poster"><Poster movie={movie} /></span>
          <span>{movie.title}<small>{movie.year}</small></span><Plus size={16} />
        </button>)}
        {!films.length && <p>No matching movies.</p>}
      </div>
    </div>
  </Modal>
}

export function GroupList({ groups, visit }) {
  return <div className="group-list">
    {groups.map(group => <button key={group._id} onClick={() => visit('group-' + group._id)}>
      <UsersRound size={20} /><span>{group.name}
        <small>{group.members.length} {group.members.length === 1 ? 'member' : 'members'} · {group.movies.length} on the list</small>
      </span><ChevronRight size={16} />
    </button>)}
  </div>
}

export function Groups({ visit, groups, code }) {
  const [name, setName] = useState('')
  const [invite, setInvite] = useState(code ?? '')
  const { busy, run, error } = useAction()
  return <div className="social-stack">
    {!!groups.length && <div className="social-card"><h2>My groups</h2><GroupList groups={groups} visit={visit} /></div>}
    <section className="social-card">
      {code ? <h2>You’ve been invited to a group</h2> : <>
        <h2>Create a friend group</h2>
        <p className="social-muted">Share a watchlist and chat about your next film. Anyone with the invite link or code can join.</p>
        <form className="social-line" onSubmit={e => {
          e.preventDefault()
          run(async () => {
            const result = await social('groups', { name })
            visit('group-' + result.code)
          })
        }}>
          <input required maxLength={48} aria-label="Group name" placeholder="Group name" value={name} onChange={e => setName(e.target.value)} />
          <button className="action primary" disabled={!name.trim() || busy}>Create group</button>
        </form>
        <hr />
        <h2>Join a group</h2>
      </>}
      <form className="social-line" onSubmit={e => {
        e.preventDefault()
        const value = invite.trim().toLowerCase().split('group-').pop()
        run(async () => {
          if (!/^[a-f0-9]{16}$/.test(value)) throw new Error('Enter a 16-character invite code or link.')
          await social('groups/' + value, { type: 'join' })
          visit('group-' + value)
        })
      }}>
        <input required aria-label="Invite code or link" placeholder="Invite code or link" value={invite} onChange={e => setInvite(e.target.value)} />
        <button className="action glass" disabled={busy || !invite.trim()}>Join group<ArrowRight size={15} /></button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
  </div>
}

export function GroupRoom({ code, catalog, open, visit }) {
  const [picking, setPicking] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [revision, setRevision] = useState(0)
  const path = 'groups/' + code
  const { data, error } = useSocial(path, revision, 5000)
  const action = useAction()
  if (error) return <p role="alert">{error}</p>
  if (!data) return <p role="status">Opening group…</p>
  function send(body, done) {
    action.run(async () => {
      await social(path, body)
      if (body.type === 'leave') return visit('groups')
      done?.()
      setRevision(v => v + 1)
    })
  }
  return <div className="social-stack">
    <section className="social-card">
      <div className="social-row">
        <h2>{data.name}</h2>
        <CopyLink label="Copy invite" url={location.origin + '/?social=group-' + code} />
      </div>
      <p className="social-muted">Invite code <strong>{code}</strong> · Anyone with the code can join.</p>
      <div className="group-members">
        {data.members.map(name => <button key={name} onClick={() => visit('@' + name)}>@{name}</button>)}
      </div>
      <hr />
      <div className="social-row">
        <h2>Shared watchlist</h2>
        <button className="follow-btn" disabled={action.busy} onClick={() => setPicking(true)}><Plus size={16} />Add movie</button>
      </div>
      {!data.movies.length && <p className="social-muted">Add a film for everyone to watch together.</p>}
      <div className="group-films">
        {favoriteMovies(data.movies, catalog).map(movie => <div key={movie.id}>
          <MovieLink movie={movie} open={open}><span className="poster"><Poster movie={movie} /></span>{movie.title}</MovieLink>
          <button className="round" aria-label={'Remove ' + movie.title} disabled={action.busy}
            onClick={() => send({ type: 'remove', movie: movie.id })}><X size={14} /></button>
        </div>)}
      </div>
      {picking && <MoviePicker title="Add to shared watchlist" catalog={catalog.filter(m => !data.movies.includes(m.id))}
        close={() => setPicking(false)} choose={movie => { setPicking(false); send({ type: 'add', movie: movie.id }) }} />}
    </section>
    {action.error && <p role="alert">{action.error}</p>}
    <section className="social-card">
      <h2><MessageCircle size={20} />Group chat</h2>
      <MessageForm label="Message the group" busy={action.busy} submit={(text, done) => send({ type: 'chat', text }, done)} />
      {!data.messages.length && <p className="social-muted">Only group members can read this chat.</p>}
      {data.messages.slice().reverse().map((message, index) =>
        <Message key={message.at + '-' + index} message={message} visit={visit} />)}
    </section>
    {!leaving ? <button className="subtle" onClick={() => setLeaving(true)}><LogOut size={15} />Leave group</button> :
      <div className="social-row"><span>{data.members.length === 1 ? 'Leaving will delete this empty group.' : 'Leave this group?'}</span>
        <button onClick={() => setLeaving(false)}>Cancel</button>
        <button className="danger action" disabled={action.busy} onClick={() => send({ type: 'leave' })}>Leave</button>
      </div>}
  </div>
}
