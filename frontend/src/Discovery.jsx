import { Fragment, useEffect, useMemo, useState } from 'react'
import {
  Brain, Clapperboard, Plus, RefreshCw, ChevronDown, ChevronLeft, ChevronRight, Clock3, Dice5, Globe2, Heart, Moon, Ticket,
  Check, Search, SlidersHorizontal, Smile, Sparkles, UsersRound, ArrowRight, X, Zap,
} from 'lucide-react'
import { backdrop, duration, GenreBar, Grid, Meta, Modal, MovieLink, Poster, SaveButton, Spotlight } from './Movies'
import { languageName, matchMovies, mixLanguages, moods, nextPair, surprisePool } from './recommendations'
import { useShelf } from './hooks'
import { genreColor, genreName } from './genres'

const artwork = {
  'Feel-good': [Smile, 'tt1049413', '#ffcd60', '#924517'],
  'Adrenaline': [Zap, 'tt6263850', '#ff9564', '#8e1c0c'],
  'Mind-bending': [Brain, 'tt1375666', '#96dbff', '#104b82'],
  'Romantic': [Heart, 'tt3783958', '#ffa1c4', '#912656'],
  'Dark': [Moon, 'tt7286456', '#c0acff', '#492b72'],
  'Magical': [Sparkles, 'tt0245429', '#80edcf', '#14635a'],
}
const reset = { language: '', minutes: '', mood: '' }

function LanguagePreferences({ languages, preferred, save, close }) {
  const [selected, setSelected] = useState(preferred)
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const choices = [...new Set([...preferred, ...languages])]
    .filter(code => languageName(code).toLowerCase().includes(query.trim().toLowerCase()))

  async function submit() {
    setSaving(true)
    try {
      await save(selected)
      close()
    } catch {
      setError(true)
      setSaving(false)
    }
  }

  return <Modal close={close}>
    <div className="language-picker">
      <h2 id="dialog-title">Preferred languages</h2>
      <p>Choose the original languages you’d like to see more often in Discover and Browse. Films in every language will still appear.</p>
      <label className="search">
        <Search size={17} />
        <input type="search" aria-label="Search languages" placeholder="Search languages" value={query}
          onChange={event => setQuery(event.target.value)} />
        {query && <button aria-label="Clear language search" onClick={() => setQuery('')}><X size={16} /></button>}
      </label>
      <div className="language-options" role="group" aria-label="Original languages">
        {choices.map(code => {
          const active = selected.includes(code)
          return <button key={code} aria-pressed={active} disabled={saving}
            onClick={() => setSelected(active ? selected.filter(item => item !== code) : [...selected, code])}>
            {active ? <Check size={15} /> : <Plus size={15} />}{languageName(code)}
          </button>
        })}
        {!choices.length && <p role="status">No matching languages.</p>}
      </div>
      {error && <p role="alert">Couldn’t save preferences. Please try again.</p>}
      <div className="form-actions">
        <button disabled={saving || !selected.length} onClick={() => { setSelected([]); setQuery('') }}>Clear all</button>
        <span aria-live="polite">{selected.length} selected</span>
        <button className="action primary" disabled={saving} onClick={submit}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </div>
  </Modal>
}

function Shelf({ name, Icon, movies, viewAll, ...props }) {
  const { row, edges, move } = useShelf(movies)
  return (
    <section className="collection">
      <div className="heading">
        <h2><Icon size={25} />{name}</h2>
        <div className="shelf-ctrl">
          <button aria-label={'View all ' + name} onClick={viewAll}>View all <ChevronRight size={16} /></button>
          {!(edges.start && edges.end) && movies.length > 1 && <>
            <button className="round" aria-label={'Previous ' + name} disabled={edges.start} onClick={() => move(-1, true)}><ChevronLeft /></button>
            <button className="round" aria-label={'Next ' + name} disabled={edges.end} onClick={() => move(1, true)}><ChevronRight /></button>
          </>}
        </div>
      </div>
      <Grid row={row} movies={movies.slice(0, 12)} shelf {...props} />
    </section>
  )
}

const pairKey = 'movie-tracker.recent-pairs'

function readPairs() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(pairKey))
    if (Array.isArray(saved)) return saved.filter(pair => Array.isArray(pair?.ids))
  } catch { /* Rotation also works in memory. */ }
  return []
}

function DoubleFeature({ catalog, library, open, pair, update }) {
  const [history, setHistory] = useState(readPairs)
  const films = pair?.ids?.map(id => catalog.find(movie => movie.id === id))
  const valid = films?.every(movie => movie && library.entries[movie.id] !== 'watched' && !library.journal[movie.id]?.rating)

  function next() {
    const suggestion = nextPair(catalog, library.entries, library.journal, history)
    if (!suggestion) return
    const recent = [...history, suggestion].slice(-100)
    setHistory(recent)
    try { sessionStorage.setItem(pairKey, JSON.stringify(recent)) } catch { /* Storage unavailable. */ }
    update({ pair: suggestion }, false)
  }
  useEffect(() => {
    if (!valid) next()
  }, [valid, catalog, library.entries, library.journal])
  if (!valid) return null
  const total = films[0].runtime + films[1].runtime
  return (
    <section className="collection double">
      <div className="heading">
        <h2><Clapperboard size={25} />Double feature</h2>
        <button onClick={next}><RefreshCw size={16} />New pair</button>
      </div>
      <div className="pair-theme"><Clock3 size={15} />{duration(total)} total{pair.genre && <> · {genreName(pair.genre)}</>}</div>
      <div className="pair" aria-live="polite">
        {films.map(movie => <MovieLink movie={movie} open={open} key={movie.id}
          style={{ '--tint': genreColor(movie.genres[0]) }}>
          <img onError={event => { event.currentTarget.hidden = true }} src={Object.values(artwork).some(([, id]) => id === movie.imdbId)
            ? '/moods/' + movie.imdbId + '.webp' : backdrop(movie.imdbId)} alt="" loading="lazy" />
          <strong>{movie.title}</strong>
          <Meta movie={movie} genres={[]} />
        </MovieLink>)}
        <span className="join"><Plus size={22} /></span>
      </div>
    </section>
  )
}

// Decorative frames use bundled artwork. Only the centered film is a recommendation.
const frames = [
  'tt1392190', 'tt15239678', 'tt9362722', 'tt0816692', 'tt1375666', 'tt6751668',
  'tt3783958', 'tt1856101', 'tt1877830', 'tt6710474', 'tt1517268',
]

function Surprise({ movie, library, open, close, again }) {
  const strip = frames.filter(id => id !== movie.imdbId).slice(0, 10)
  return (
    <Modal close={close}>
      <div className="surprise-card" style={{ '--tint': genreColor(movie.genres[0]) }}>
        <div className="eyebrow"><Ticket size={18} />Tonight’s pick</div>
        <div className="reel" key={movie.id}>
          <div className="reel-track">
            {[...strip.slice(0, 8), movie.imdbId, ...strip.slice(8)].map((imdbId, i) => i === 8
              ? <MovieLink key={i} movie={movie} open={open} className="poster winner" aria-label={'Details for ' + movie.title}>
                <Poster movie={movie} />
              </MovieLink>
              : <span key={i} className="poster" aria-hidden="true"><Poster movie={{ imdbId }} /></span>)}
          </div>
        </div>
        <div className="ticket-copy" key={'ticket-' + movie.id} aria-live="polite">
          <h2 id="dialog-title">{movie.title}</h2>
          <Meta movie={movie} />
          <div className="actions">
            <MovieLink movie={movie} open={open} className="action primary">More info<ArrowRight size={16} /></MovieLink>
            <SaveButton library={library} movie={movie} compact />
          </div>
        </div>
        {again && <button className="reroll" onClick={again}><Dice5 size={18} />Roll again</button>}
      </div>
    </Modal>
  )
}

export default function Discovery({ sections, collections, go, library, open, filters, update, limit, more, loading, preferred, saveLanguages }) {
  const [pick, setPick] = useState(null)
  const [editing, setEditing] = useState(false)
  const { pair, spotlight = 0, language = '', minutes = '', mood = '' } = filters
  const filtered = mood || language || minutes
  const catalog = sections.catalog
  const languages = useMemo(() => [...new Set(catalog.map(movie => movie.language))]
    .filter(code => code && code !== 'xx')
    .sort((a, b) => languageName(a).localeCompare(languageName(b))), [catalog])
  const matches = useMemo(() => matchMovies(catalog, { mood, language, minutes }, library.journal),
    [catalog, mood, language, minutes, library.journal])
  const ordered = useMemo(() => filtered && !language ? mixLanguages(matches, preferred) : matches,
    [matches, filtered, language, preferred])
  const pool = useMemo(() => library.loading ? [] : surprisePool(matches, library.entries, library.journal, preferred),
    [matches, library.loading, library.entries, library.journal, preferred])

  function roll() {
    const choices = pool.filter(movie => movie.id !== pick?.id)
    if (choices.length) setPick(choices[Math.floor(Math.random() * choices.length)])
  }
  useEffect(() => {
    function shortcut(event) {
      if (event.key.toLowerCase() !== 's' || event.metaKey || event.ctrlKey || event.altKey ||
        event.target.closest('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]')) return
      roll()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [pool, pick])
  return (
    <>
      {sections.picks.length ? <Spotlight index={spotlight} setIndex={index => update({ spotlight: index }, false)} picks={sections.picks} library={library} open={open} /> : loading && <div className="hero loading" />}
      <section className="finder" aria-label="Movie finder">
        <div className="heading">
          <div className="finder-title">
            <h2>What’s your mood?</h2>
            <button className="tune" aria-haspopup="dialog" disabled={loading || !languages.length}
              title={preferred.map(languageName).join(', ') || 'Choose preferred languages'} onClick={() => setEditing(true)}>
              <SlidersHorizontal size={16} />Preferences
              {preferred.length > 0 && <span>{preferred.length}</span>}
            </button>
          </div>
          <div className="preferences">
            <label>
              <Globe2 size={17} />
              <select aria-label="Original language" value={language} onChange={e => update({ language: e.target.value })}>
                <option value="">Any language</option>
                {languages.map(code => <option key={code} value={code}>{languageName(code)}</option>)}
              </select>
              <ChevronDown size={15} />
            </label>
            <label>
              <Clock3 size={17} />
              <select aria-label="Maximum runtime" value={minutes} onChange={e => update({ minutes: e.target.value })}>
                <option value="">Any length</option>
                <option value="90">Up to 90 min</option>
                <option value="120">Up to 2 hours</option>
                <option value="150">Up to 2½ hours</option>
              </select>
              <ChevronDown size={15} />
            </label>
            <button className="shuffle" aria-label="Surprise me" aria-haspopup="dialog" disabled={!pool.length} onClick={roll}
              title={pool.length ? 'Pick an unseen film (S)' : 'No unseen matches'}><Dice5 size={19} />Surprise me</button>
          </div>
        </div>
        <div className="moods">
          {Object.keys(moods).map(name => {
            const [Icon, id, color, tint] = artwork[name]
            return <button key={name} aria-pressed={mood === name} onClick={() => update({ mood: mood === name ? '' : name })}
              style={{ '--color': color, '--tint': tint }}>
              <img src={'/moods/' + id + '.webp'} alt="" />
              <Icon size={24} />
              {name}
            </button>
          })}
        </div>
      </section>
      {filtered ? <section className="collection" key={[mood, minutes, language].join('-')}>
        <div className="heading">
          <h2 aria-live="polite">{matches.length.toLocaleString()} {matches.length === 1 ? 'match' : 'matches'}</h2>
          <button onClick={() => update(reset)}><X size={16} />Clear filters</button>
        </div>
        {matches.length ? <Grid movies={ordered.slice(0, limit)} library={library} open={open} preferred={preferred} /> :
          <p role="status">Try a different mood, language or length.</p>}
        {matches.length > limit && <button className="action glass more" onClick={more}>Show more movies</button>}
      </section> : Object.entries(collections).map(([key, [name, Icon]]) => sections[key].length > 0 && (
        <Fragment key={key}>
          <Shelf name={name} Icon={Icon} movies={sections[key]} viewAll={() => go(key)}
            ranked={key === 'top' || key === 'trending'} library={library} open={open} preferred={preferred} />
          {key === 'picks' && <section className="night-banner">
            <div className="night-posters" aria-hidden="true">
              {['tt3783958', 'tt9362722', 'tt0816692'].map(imdbId => <Poster movie={{ imdbId }} key={imdbId} />)}
            </div>
            <div>
              <h2>Movie Night</h2>
              <p>Invite friends and vote on a movie to watch together.</p>
            </div>
            <button className="action primary" onClick={() => go('night')}><UsersRound size={18} />Start or join <ArrowRight size={17} /></button>
          </section>}
          {key === 'top' && !loading && <DoubleFeature {...{ catalog, library, open, pair, update }} />}
        </Fragment>
      ))}
      <GenreBar browse={genre => go('browse', genre)} />
      {editing && <LanguagePreferences languages={languages} preferred={preferred} save={saveLanguages} close={() => setEditing(false)} />}
      {pick && <Surprise movie={pick} open={open} library={library} close={() => setPick(null)} again={pool.length > 1 ? roll : null} />}
    </>
  )
}
