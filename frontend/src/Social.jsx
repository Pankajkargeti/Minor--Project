import { useMemo, useState } from 'react'
import {
  ArrowRight, AtSign, ChevronRight, Eye, EyeOff, Globe2, LockKeyhole, Ticket, Heart, LogOut, MessagesSquare, PencilLine, Search, UsersRound,
} from 'lucide-react'
import { changeAccount } from './libraryApi'
import { useAction, useSocial } from './socialHooks'
import { Follow, Identity, Pager, Reviews } from './Community'
import { GroupRoom, Groups, MoviePicker } from './Groups'
import { Modal } from './Movies'
import { ReadingList } from './Critics'
import { CopyLink } from './Favorites'

function AccountForm() {
  const [signup, setSignup] = useState(false)
  const [visible, setVisible] = useState(false)
  const { busy, error, run } = useAction()
  function switchMode(create) {
    setSignup(create)
    setVisible(false)
  }
  return (
    <form className="account-form" onSubmit={event => {
      event.preventDefault()
      const credentials = Object.fromEntries(new FormData(event.currentTarget))
      run(() => changeAccount(signup ? 'signup' : 'login', credentials))
    }}>
      <h2 className="pass-stub" id="dialog-title">
        <Ticket size={22} />MovieTracker
      </h2>
      <div className="account-tabs">
        <button type="button" aria-pressed={signup} disabled={busy} onClick={() => switchMode(true)}>Create account</button>
        <button type="button" aria-pressed={!signup} disabled={busy} onClick={() => switchMode(false)}>Sign in</button>
      </div>
      <div className="account-field">
        <label htmlFor="username">Username</label>
        <div>
          <AtSign size={17} />
          <input id="username" name="username" minLength={2} maxLength={24} pattern="[A-Za-z0-9_]{2,24}"
            title="2–24 letters, numbers or underscores" placeholder={signup ? 'Choose a username' : 'Your username'}
            required autoComplete="username" />
        </div>
      </div>
      <div className="account-field">
        <label htmlFor="password">Password</label>
        <div>
          <LockKeyhole size={17} />
          <input id="password" name="password" type={visible ? 'text' : 'password'} minLength={6} maxLength={128}
            placeholder={signup ? 'At least 6 characters' : 'Your password'} required autoComplete={signup ? 'new-password' : 'current-password'} />
          <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="action primary" disabled={busy}>{signup ? 'Create account' : 'Sign in'}<ArrowRight size={17} /></button>
      <small>{signup ? 'Your guest library moves with you. Existing notes stay private. New written reviews are public by default.' :
        'Your guest library stays separate on this browser.'}</small>
    </form>
  )
}

export function AccountDialog({ close }) {
  return <Modal close={close}><AccountForm /></Modal>
}

function People({ list, visit, refresh, revision, signIn }) {
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const search = query.trim().replace(/^@/, '')
  const { data, error } = useSocial('people?list=' + list + '&offset=' + page * 24 + '&q=' + encodeURIComponent(search), revision)
  return <section className="social-card">
    <h2>{list === 'people' ? 'Find people' : list === 'followers' ? 'Followers' : 'People you follow'}</h2>
    <label className="social-search"><Search size={17} /><input type="search" value={query} aria-label="Search usernames"
      maxLength={25} placeholder="Search by username" onChange={e => { setQuery(e.target.value); setPage(0) }} /></label>
    {error && <p role="alert">{error}</p>}
    {data?.people.map(person => <div className="person-row" key={person.username}>
      <Identity person={person} visit={visit} /><Follow person={person} refresh={refresh} signIn={signIn} />
    </div>)}
    {data && <Pager page={page} setPage={setPage} more={data.more} />}
    {data && !data.people.length && <p className="social-muted">{search ? 'No usernames match.' :
      list === 'followers' ? 'No followers yet. Share your profile with a friend.' :
      list === 'following' ? 'Find people to follow and their reviews will appear in your feed.' : 'No profiles yet.'}</p>}
  </section>
}

const tabs = [
  ['feed', 'Everyone', Globe2], ['friends', 'Following', Heart], ['people', 'People', Search], ['groups', 'Groups', UsersRound],
]

function Dashboard({ section, visit, library, catalog, open, editProfile, go, signIn }) {
  const [picking, setPicking] = useState(false)
  const [version, setVersion] = useState(0)
  const refresh = () => setVersion(v => v + 1)
  const { username, profile } = library.account ?? {}
  const author = section.startsWith('@') ? section.slice(1).toLowerCase() : ''
  const own = author === username
  const code = section.startsWith('group-') ? section.slice(6) : ''
  const groupView = section === 'groups' || !!code
  const peopleView = ['people', 'following', 'followers'].includes(section)
  const selected = groupView ? 'groups' : peopleView ? 'people' : section
  const revision = useMemo(() => ({}), [version, profile, library.journal])
  const person = useSocial(author ? 'people/' + encodeURIComponent(author) : null, revision)
  const groups = useSocial(groupView ? 'groups' : null, version)
  const suggested = useSocial(peopleView ? null : 'people?list=suggested', version)
  const { busy, run, error } = useAction()
  const info = person.data
  const suggestions = suggested.data?.people.filter(person => person.username !== author)
  const view = { visit, refresh, revision, signIn }
  return <>
    {person.error && <p role="alert">{person.error}</p>}
    {error && <p role="alert">{error}</p>}
    {author && !info && !person.error && <p role="status">Loading profile…</p>}
    {info && <div className="social-cover" style={{ '--cover': 'url("' + info.cover + '")' }}>
      <img src={info.avatar} alt="" />
      <div>
        <h1>{info.name}</h1>
        <span>@{info.username}</span>
        <div className="social-counts">
          <button onClick={() => visit('@' + info.username)}><b>{info.reviews}</b> {info.reviews === 1 ? 'Review' : 'Reviews'}</button>
          <button disabled={!own} onClick={() => visit('followers')}><b>{info.followers}</b> {info.followers === 1 ? 'Follower' : 'Followers'}</button>
          <button disabled={!own} onClick={() => visit('following')}><b>{info.following}</b> Following</button>
        </div>
      </div>
      <div className="account-controls">
        <CopyLink label="Copy profile link" url={location.origin + '/?social=@' + info.username} />
        {own ? <button className="glass action" onClick={editProfile}>Viewing stats</button> :
          <Follow person={info} refresh={refresh} signIn={signIn} />}
      </div>
    </div>}
    <div className="social-tabs" data-guest={!username}>
      {tabs.filter(([key]) => username || key === 'feed' || key === 'people').map(([key, label, Icon]) =>
        <button key={key} aria-pressed={selected === key} onClick={() => visit(key)}>
          <Icon size={16} />{label}
        </button>)}
      {username ? <button aria-pressed={!!own} onClick={() => visit('@' + username)}><AtSign size={16} />My profile</button> :
        <button onClick={signIn}><AtSign size={16} />Sign in</button>}
      <button className="action primary" onClick={signIn ?? (() => setPicking(true))}><PencilLine size={17} />Write a review</button>
    </div>
    {picking && <MoviePicker title="Choose a movie to review" catalog={catalog} close={() => setPicking(false)}
      choose={movie => { setPicking(false); open(movie, true) }} />}
    {!person.error && <div className="social-columns">
      <div>
        {groupView ? groups.error ? <p role="alert">{groups.error}</p> : !groups.data ? <p role="status">Loading groups…</p> :
          code && groups.data.some(g => g._id === code) ? <GroupRoom code={code} catalog={catalog} visit={visit} open={open} /> :
            <Groups groups={groups.data} code={code} visit={visit} /> :
          peopleView ? <People list={section} {...view} /> :
          <>
            <h2 className="feed-title">{author ? 'Public reviews' : section === 'friends' ? 'From people you follow' : 'Latest reviews'}</h2>
            <Reviews {...view} library={library} open={open}
              query={author ? 'author=' + encodeURIComponent(author) : section === 'friends' ? 'feed=following' : ''}>
              {section === 'feed' ? <ReadingList catalog={catalog} open={open}
                write={signIn ?? (movie => movie ? open(movie, true) : setPicking(true))} /> :
              <div className="social-card first-review">
                <MessagesSquare size={30} />
                <h2>{author ? 'No shared reviews yet' : section === 'friends' ? 'Your feed is quiet' : 'Start the conversation'}</h2>
                <p className="social-muted">{section === 'friends' ? 'Follow people to see their latest reviews here.' :
                  author && !own ? 'Public reviews will appear here.' : 'Be the first to review a film.'}</p>
                {section === 'friends' ? <button className="action glass" onClick={() => visit('people')}>Find people</button> :
                  username && (!author || own) && <button className="action glass" onClick={() => go('journal')}>Open journal<ArrowRight size={15} /></button>}
              </div>}
            </Reviews>
          </>}
      </div>
      <aside className="social-stack">
        {!username && <section className="social-card invite-card">
          <h2>Join the conversation</h2>
          <p className="social-muted">Sign in to publish reviews, like posts and comments, and follow people.</p>
          <button className="social-link" onClick={signIn}>Sign in or create an account<ChevronRight size={16} /></button>
        </section>}
        {!peopleView && !!suggestions?.length && <section className="social-card">
          <h2>{username ? 'People to follow' : 'Discover people'}</h2>
          {suggestions.map(person => <div className="person-row" key={person.username}>
            <Identity person={person} visit={visit} /><Follow person={person} refresh={refresh} signIn={signIn} />
          </div>)}
          <button className="social-link" onClick={() => visit('people')}>Find people<ChevronRight size={16} /></button>
        </section>}
        {username && <section className="social-card invite-card">
          <div className="social-row">
            <Identity person={{ ...profile, username }} visit={visit} />
            <button className="subtle" disabled={busy} onClick={() => run(() => changeAccount('logout'))}><LogOut size={15} />Sign out</button>
          </div>
          <CopyLink label="Copy my profile link" url={location.origin + '/?social=@' + username} />
        </section>}
      </aside>
    </div>}
  </>
}

export default function Social(props) {
  const { library, section } = props
  if (library.loading) return <p role="status">Loading community…</p>
  if (library.unavailable) return null
  if (section.startsWith('@') && !/^@[a-z0-9_]{2,24}$/i.test(section)) return <p role="alert">No such movie fan.</p>
  const membersOnly = section.startsWith('group-') || ['groups', 'friends', 'following', 'followers'].includes(section)
  return <section className="social">
    {!library.account && membersOnly ? <div className="social-welcome">
      <div>
        <h1>{section.startsWith('group-') ? 'Join your friends' : 'Welcome back'}<em>.</em></h1>
        <p>Sign in or create an account to continue.</p>
        <button className="social-link" onClick={() => props.visit('feed')}>Browse public reviews<ArrowRight size={16} /></button>
      </div>
      <AccountForm />
    </div> : <Dashboard {...props} />}
  </section>
}
