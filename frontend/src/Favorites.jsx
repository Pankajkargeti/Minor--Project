import { useState } from 'react'
import { Check, Copy, Pencil, Plus, Search, UsersRound, X } from 'lucide-react'
import { MovieLink, Poster, SaveButton } from './Movies'
import { genreName } from './genres'

export function CopyLink({ url: source, label }) {
  // Preserve existing guest sessions on the previous site, but share the new public address.
  const url = source.replace('https://movie-tracker-demo.vercel.app/', 'https://rowseven.vercel.app/')
  const [status, setStatus] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('copied')
      setTimeout(() => setStatus(''), 2400)
    } catch {
      setStatus('manual')
    }
  }
  return <div className="copy-link">
    <button type="button" onClick={copy} aria-live="polite">
      {status === 'copied' ? <><Check size={16} />Link copied</> : <><Copy size={16} />{label}</>}
    </button>
    {status === 'manual' && <input aria-label="Copy this link" readOnly value={url} onFocus={e => e.target.select()} autoFocus />}
  </div>
}

export function favoriteMovies(ids = [], catalog) {
  return ids.map(id => catalog.find(m => m.id === id)).filter(Boolean)
}

export function FavoritePicker({ catalog, journal, ids, change }) {
  const [query, setQuery] = useState('')
  const search = query.toLowerCase().trim()
  const matches = catalog.filter(m => m.title.toLowerCase().includes(search)).sort((a, b) =>
    search ? Number(b.title.toLowerCase().startsWith(search)) - Number(a.title.toLowerCase().startsWith(search))
      : (journal[b.id]?.rating || 0) - (journal[a.id]?.rating || 0))
  function toggle(id) {
    change(ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id])
  }
  return <div className="favorite-picker">
    <div className="chosen">
      {favoriteMovies(ids, catalog).map(movie =>
        <button type="button" key={movie.id} aria-label={'Remove ' + movie.title} onClick={() => toggle(movie.id)}>
          {movie.title} <X size={14} />
        </button>)}
    </div>
    <label><Search size={17} /><input type="search" placeholder="Search the catalog" aria-label="Search favorites"
      value={query} maxLength={120} onChange={e => setQuery(e.target.value)} />
      {query && <button type="button" aria-label="Clear favorite search" onClick={() => setQuery('')}><X size={16} /></button>}
      <small>{ids.length}/4</small>
    </label>
    <div className="favorite-options" key={search}>
      {!matches.length && <p>No titles found in the local catalog.</p>}
      {matches.slice(0, 40).map(movie => {
        const picked = ids.includes(movie.id)
        return <button type="button" key={movie.id} aria-pressed={picked} disabled={!picked && ids.length === 4}
          onClick={() => toggle(movie.id)}>
          <span className="poster"><Poster movie={movie} /></span>
          <span>{movie.title}<small>{[movie.year, ...movie.genres.slice(0, 2).map(genreName)].filter(Boolean).join(' · ')}</small></span>
          {picked ? <Check size={18} /> : <Plus size={18} />}
        </button>
      })}
    </div>
  </div>
}

export function TopFour({ profile, catalog, open, edit }) {
  const films = favoriteMovies(profile.top, catalog)
  const share = new URLSearchParams({ top: films.map(m => m.id).join(','), name: profile.name })
  return <section className="top-four">
    <div className="heading">
      <h3>My Top 4</h3>
      {!!films.length && <CopyLink key={String(share)} url={location.origin + '/#' + share} label="Copy link" />}
      <button onClick={edit}><Pencil size={14} />Edit</button>
    </div>
    <div className="four-posters">
      {Array.from({ length: 4 }, (_, i) => films[i] ?
        <MovieLink className="poster" movie={films[i]} key={films[i].id} open={open} aria-label={films[i].title} title={films[i].title}>
          <Poster movie={films[i]} /><b>{i + 1}</b>
        </MovieLink> :
        <button key={'add' + i} onClick={edit} aria-label={'Add favorite ' + (i + 1)}><Plus /></button>)}
    </div>
    <p className="profile-note">{films.length ? 'Your link shares only your display name and these picks.' : 'Choose your favorites to bring to Movie Night.'}</p>
  </section>
}

export function SharedFavorites({ catalog, library, open, go }) {
  const params = new URLSearchParams(location.hash.slice(1))
  const ids = (params.get('top') || '').split(',').slice(0, 4).map(id => /^\d+$/.test(id) ? Number(id) : id)
  const films = favoriteMovies([...new Set(ids)], catalog)
  return <section className="shared-picks">
    <span className="eyebrow">Shared favorites</span>
    <h1>{params.get('name')?.slice(0, 32) || 'Movie fan'}’s Top 4</h1>
    <div className="four-posters">
      {films.map(movie => <div key={movie.id}>
        <MovieLink movie={movie} open={open}><span className="poster"><Poster movie={movie} /></span>{movie.title}</MovieLink>
        {library.entries[movie.id] === 'watched' ? <span><Check size={16} /> Watched</span> : <SaveButton compact library={library} movie={movie} />}
      </div>)}
    </div>
    {!films.length && <p>These favorites couldn’t be found.</p>}
    <button className="action primary" onClick={() => go('night')}><UsersRound size={19} />Start a movie night</button>
  </section>
}
