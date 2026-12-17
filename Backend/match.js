// Curated picks outside the CSV have no story keywords. Use the same vocabulary
// as the catalog and only surface themes that won't give away plot twists.
const pickThemes = {
  tt15398776: ['world war ii', 'scientist', 'politics'],
  tt9362722: ['superhero', 'parallel universe', 'coming of age'],
  tt1877830: ['superhero', 'detective', 'corruption'],
  tt6751668: ['class differences', 'family relationships', 'dark comedy'],
  tt1856101: ['artificial intelligence', 'dystopia', 'cyberpunk'],
  tt3783958: ['jazz', 'musical', 'love', 'bittersweet', 'ambition'],
  tt6710474: ['parallel universe', 'family relationships', 'martial arts'],
  tt1517268: ['satire', 'identity', 'fish out of water'],
  tt6263850: ['superhero', 'buddy comedy', 'parallel universe'],
  tt12037194: ['post-apocalyptic', 'revenge', 'desert'],
  tt1745960: ['pilot', 'friendship', 'rivalry'],
  tt7286456: ['loneliness', 'dark comedy', 'psychological thriller'],
  tt1630029: ['alien planet', 'family relationships', 'underwater'],
  tt2948372: ['jazz', 'afterlife', 'musician'],
  tt1160419: ['desert', 'prophecy', 'alien planet', 'politics'],
  tt15239678: ['desert', 'prophecy', 'alien planet', 'politics'],
}
const themes = new Set([
  ...Object.values(pickThemes).flat(), 'space travel', 'astronaut', 'time travel', 'robot',
  'virtual reality', 'survival', 'rescue', 'race against time', 'redemption', 'dream',
  'memory', 'heist', 'love story', 'heartbreak', 'time paradox', 'magic', 'friendship',
  'organized crime', 'espionage', 'conspiracy', 'road trip', 'based on true story',
  'self discovery', 'alien', 'future', 'investigation', 'treasure hunt', 'fairy tale',
  'vampire', 'zombie', 'ghost', 'monster', 'haunted house', 'high school', 'sport',
])

function traits(movie) {
  const weights = new Map()
  for (const genre of movie.genres) {
    weights.set(genre, genre === 'Drama' ? 0.6 : ['Action', 'Comedy', 'Thriller'].includes(genre) ? 1 : 1.6)
  }
  for (const theme of movie.keywords ?? pickThemes[movie.imdbId] ?? []) {
    if (themes.has(theme)) weights.set(theme[0].toUpperCase() + theme.slice(1), 1.8)
  }
  for (const name of movie.cast ?? []) weights.set('Starring ' + name, 1.2)
  for (const name of movie.director ?? []) weights.set('Directed by ' + name, 2.5)
  return weights
}

// Use the closest favorite per viewer. Listing four favorites gives broader
// coverage but no extra votes compared with someone who chose just one.
function connection(favorites, candidate) {
  let best = { strength: 0 }
  for (const film of favorites) {
    const links = []
    for (const [label, weight] of film.tags) {
      if (candidate.tags.has(label)) links.push({ label, weight })
    }
    links.sort((a, b) => b.weight - a.weight)
    const strength = links.slice(0, 3).reduce((sum, link) => sum + link.weight, 0)
    if (strength > best.strength) {
      best = { strength, id: film.movie.id, reasons: links.slice(0, 2).map(link => link.label) }
    }
  }
  return best
}

export function createMatcher(movies, picks) {
  const catalog = new Map(movies.map(movie => [movie.id, movie]))
  const ids = new Map(movies.filter(m => m.imdbId).map(m => [m.imdbId, m.id]))
  for (const pick of picks) {
    const id = ids.get(pick.imdbId) ?? pick.imdbId
    catalog.set(id, { ...catalog.get(id), ...pick, id })
  }
  const films = new Map()
  for (const movie of catalog.values()) films.set(movie.id, { movie, tags: traits(movie) })

  function shortlist(groups, excluded, minutes) {
    const favorites = groups.map(group => group.map(id => films.get(id)))
    const skip = new Set([...groups.flat(), ...excluded])
    const results = []
    for (const candidate of films.values()) {
      const { movie } = candidate
      if (skip.has(movie.id) || skip.has(movie.imdbId) ||
        (minutes && (!movie.runtime || movie.runtime > minutes))) continue
      const links = favorites.map(group => connection(group, candidate))
      const strengths = links.map(link => link.strength)
      const coverage = strengths.filter(Boolean).length
      if (!coverage) continue
      // Maximize the number represented first. Among those, prioritize the
      // weakest fit, limiting how much one superfan can influence the order.
      const floor = Math.min(...strengths)
      const mean = strengths.reduce((sum, x) => sum + Math.min(x, floor + 1), 0) / groups.length
      const quality = (movie.rating ?? 5) / 5 + Math.min(0.6, Math.log10(1 + (movie.votes ?? 0)) * 0.15)
      results.push({ id: movie.id, coverage, score: floor + mean * 0.5 + quality,
        links: links.map(link => link.strength ? { id: link.id, reasons: link.reasons } : null) })
    }
    return results.sort((a, b) => b.coverage - a.coverage || b.score - a.score)
      .slice(0, 5).map(({ id, links }) => ({ id, links }))
  }
  return { has: id => films.has(id), shortlist }
}
