import { useState } from 'react'
import { ArrowUpRight, Film, Info } from 'lucide-react'
import { genreMix, genreName } from './genres'
import { shortcuts } from './Movies'

const icons = Object.fromEntries(shortcuts)

// One spoke per percentage point. A wider space separates neighboring genres.
function Dial({ parts, active, preview, select }) {
  const Icon = icons[active.genre] ?? Film
  return (
    <div className="dial" onMouseLeave={() => preview(null)}>
      <svg className="spokes" viewBox="-100 -100 200 200" aria-hidden="true">
        {parts.map(({ genre, percent, offset, color }) => (
          <g key={genre} stroke={color} className={active.genre === genre ? 'lit' : ''}
            onMouseEnter={() => preview(genre)} onClick={() => select(genre)}>
            <circle r="77" fill="none" pathLength="100" transform="rotate(-90)" strokeWidth="42" opacity="0"
              strokeDasharray={percent + ' 100'} strokeDashoffset={-offset} />
            {Array.from({ length: percent }, (_, i) => {
              const gap = parts.length > 1 && percent > 1 ? .55 : 0
              const angle = (offset + gap + (i + .5) * (percent - 2 * gap) / percent) * 3.6
              return <line key={i} y1="-66" y2="-88" transform={`rotate(${angle})`} />
            })}
          </g>
        ))}
      </svg>
      <div key={active.genre} className="dial-label">
        <Icon size={20} />
        <strong>{active.percent}<small>%</small></strong>
        {genreName(active.genre)}
      </div>
    </div>
  )
}

export default function GenreMix({ genres, similar, browse }) {
  const [selected, setSelected] = useState(null)
  const [preview, setPreview] = useState(null)
  const parts = genreMix(genres, similar)
  const pinned = parts.find(p => p.genre === selected) ?? parts[0]
  const active = parts.find(p => p.genre === preview) ?? pinned
  return (
    <section className="mix" aria-label="Genre mix" style={{ '--active': active.color }}>
      <div className="mix-title">
        <h2>Genre mix</h2>
        <button popoverTarget="mix-info" aria-label="How genre mix works"><Info size={17} /></button>
        <div id="mix-info" popover="auto">
          These percentages are estimates. Each genre counts once for this film and once for each related
          film that shares it. The chart shows each genre’s share of the total.
        </div>
      </div>
      <div className="mix-body">
        <Dial parts={parts} active={active} preview={setPreview} select={setSelected} />
        <div className="mix-options">
          <div className="mix-list" onMouseLeave={() => setPreview(null)}>
            {parts.map(({ genre, percent, color }) =>
              <button key={genre} onClick={() => setSelected(genre)} aria-pressed={pinned.genre === genre}
                className={active.genre === genre ? 'highlight' : ''} style={{ '--part': color }}
                onMouseEnter={() => setPreview(genre)} onFocus={() => setPreview(genre)} onBlur={() => setPreview(null)}>
                <i />{genreName(genre)}<b>{percent}%</b>
              </button>
            )}
          </div>
          <button className="explore" onClick={() => browse(pinned.genre)}>
            Explore {genreName(pinned.genre)} <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
    </section>
  )
}
