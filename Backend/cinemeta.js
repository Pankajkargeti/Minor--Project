const base = 'https://v3-cinemeta.strem.io'
export const imdbPattern = /^tt\d{7,10}$/

export function normalize(meta) {
  if (!imdbPattern.test(meta?.id) || !meta.name || meta.type !== 'movie') return null
  const trailer = meta.trailerStreams?.find(({ ytId }) => /^[\w-]{11}$/.test(ytId))
  return {
    id: meta.id,
    imdbId: meta.id,
    title: meta.name,
    year: meta.year || meta.releaseInfo || null,
    genres: (meta.genres || []).map((g) => g === 'Sci-Fi' ? 'Science Fiction' : g),
    runtime: parseInt(meta.runtime, 10) || null,
    rating: Number(meta.imdbRating) || null,
    overview: meta.description || '',
    director: meta.director || [],
    cast: meta.cast || [],
    writer: meta.writer || [],
    country: meta.country,
    awards: meta.awards,
    release_date: meta.released?.slice(0, 10),
    trailer: trailer?.ytId,
  }
}

export function createCinemeta(request = fetch) {
  const cache = new Map()

  // Share in-flight requests, retain only successful normalized responses.
  async function read(path, parse) {
    const hit = cache.get(path)
    if (hit && hit.expires > Date.now()) return hit.value
    const value = request(base + path, { signal: AbortSignal.timeout(6000) })
      .then(async (response) => {
        if (!response.ok) throw new Error('Cinemeta unavailable')
        return parse(await response.json())
      })
    cache.set(path, { value, expires: Date.now() + 15 * 60_000 })
    if (cache.size > 250) cache.delete(cache.keys().next().value)
    try {
      return await value
    } catch (error) {
      cache.delete(path)
      throw error
    }
  }

  const catalog = (suffix) =>
    read('/catalog/movie/top' + suffix + '.json', ({ metas }) =>
      metas.map(normalize).filter(Boolean),
    )
  return {
    trending: () => catalog(''),
    search: (query) => catalog('/search=' + encodeURIComponent(query)),
    details: (id) => read('/meta/movie/' + id + '.json', ({ meta }) => normalize(meta)),
  }
}
