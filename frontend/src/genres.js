const colors = {
  Action: '#ff865f', 'Science Fiction': '#86bdff', Comedy: '#ffcf5d',
  Drama: '#be97ff', Horror: '#92dfc5', Romance: '#ff8daa',
  Thriller: '#a6b9ff', Adventure: '#fbb57c', Fantasy: '#d998fa',
  Crime: '#6bd4ce', Mystery: '#ff99c6', Animation: '#7adcb0',
  History: '#ebbd73', Biography: '#78c7dc', Music: '#fe90a0',
}

export function genreName(genre) {
  return genre === 'Science Fiction' ? 'Sci-Fi' : genre
}

export function genreColor(genre, index = 0) {
  return colors[genre] ?? 'hsl(' + (index * 137 + 165) % 360 + ' 65% 70%)'
}

// Count each tag on this film once, plus one for each related film sharing it.
// Distribute leftover percentage points by largest remainder so the ring closes.
export function genreMix(genres, similar) {
  const weights = [...new Set(genres)].map(genre => ({
    genre, weight: 1 + similar.filter(film => film.genres.includes(genre)).length,
  }))
  const total = weights.reduce((sum, item) => sum + item.weight, 0)
  const parts = weights.map(({ genre, weight }) => ({
    genre, percent: Math.floor(weight * 100 / total), remainder: (weight * 100) % total,
  }))
  const leftover = 100 - parts.reduce((sum, item) => sum + item.percent, 0)
  parts.sort((a, b) => b.remainder - a.remainder)
  let offset = 0
  return parts.map(({ genre, percent }, index) => ({ genre, percent: percent + Number(index < leftover) }))
    .sort((a, b) => b.percent - a.percent)
    .map(({ genre, percent }, index) => {
      const part = { genre, percent, offset, color: genreColor(genre, index) }
      offset += percent
      return part
    })
}
