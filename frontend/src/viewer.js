import { avatars, covers } from './appearance.js'
export { avatars, covers }

export const profileKey = 'movie-tracker.profile.v1'
const defaults = { name: 'Movie fan', avatar: avatars.Orbit, cover: covers.Interstellar }

export function readProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey))
    if (saved && typeof saved.name === 'string' && saved.name.trim() && saved.name.length <= 32 &&
      Object.values(covers).includes(saved.cover) && (Object.values(avatars).includes(saved.avatar) ||
        /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(saved.avatar))) {
      const top = Array.isArray(saved.top) ? [...new Set(saved.top.filter(id =>
        Number.isSafeInteger(id) || (typeof id === 'string' && /^tt\d{7,10}$/.test(id))))].slice(0, 4) : []
      const preferredLanguages = Array.isArray(saved.preferredLanguages)
        ? [...new Set(saved.preferredLanguages.filter(code =>
          typeof code === 'string' && /^[a-z]{2,3}$/.test(code) && code !== 'xx'))].slice(0, 64) : []
      return { ...saved, top, preferredLanguages }
    }
  } catch {
    // The browser can block storage or contain a damaged preference.
  }
  return defaults
}

// Only the small, square preview is stored. The original stays on the device.
export async function portrait(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG or WebP up to 10 MB.')
  }
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const side = Math.min(image.width, image.height)
    const context = canvas.getContext('2d')
    context.fillStyle = '#17181e'
    context.fillRect(0, 0, 256, 256)
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256)
    return canvas.toDataURL('image/jpeg', .9)
  } finally {
    image.close()
  }
}

export function viewingStats(movies, { entries, journal }) {
  const genres = new Map()
  const languages = new Set()
  const decades = new Set()
  const favorites = []
  let watched = 0, minutes = 0, known = 0
  for (const movie of movies) {
    const entry = journal[movie.id]
    if (entry?.rating >= 8) favorites.push(movie)
    if (entries[movie.id] !== 'watched') continue
    watched++
    if (movie.runtime) {
      minutes += movie.runtime
      known++
    }
    if (movie.language && movie.language !== 'xx') languages.add(movie.language)
    if (/^\d{4}$/.test(movie.year)) decades.add(Math.floor(movie.year / 10))
    for (const genre of new Set(entry?.genres ?? movie.genres)) {
      genres.set(genre, (genres.get(genre) ?? 0) + 1)
    }
  }
  favorites.sort((a, b) => journal[b.id].rating - journal[a.id].rating || journal[b.id].updatedAt - journal[a.id].updatedAt)
  return {
    watched, minutes, known,
    watchlist: Object.values(entries).filter(status => status === 'watchlist').length,
    reviews: Object.values(journal).filter(item => item.review?.trim()).length,
    languages: languages.size, decades: decades.size, genres: genres.size,
    topGenres: [...genres].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3),
    favorites: favorites.slice(0, 5),
  }
}
