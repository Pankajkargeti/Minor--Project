# Backend and data reference

[Project README](../README.md) · [Operations](OPERATIONS.md)

## MongoDB and library API

For an existing MongoDB server, set `MONGODB_URI` in the environment or a root `.env` file and restart the app. Include a database name. For example, a local installation might use the following setting.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/movie_tracker
```

This skips the managed local MongoDB process. Switching databases does not copy existing records. The app needs read/write and index creation access to `library`, `nights`, `users`, `sessions`, `authAttempts` and `groups`. The library uses a unique index on `owner` and `movieId`. Account passwords use salted scrypt hashes. MongoDB TTL indexes clean up expired sessions, sign-in counters and Movie Night rooms. The default local database is intended for personal use on a trusted machine. It runs without database authentication. Keep the server bound to loopback.

Call `GET /api/library` first and send its cookie on subsequent requests. Writes use JSON. The API validates the movie ID, snapshot, list status and journal fields.

| Endpoint | Behavior |
| --- | --- |
| `GET /api/library` | Returns `entries`, `journal` and movie `details` keyed by movie ID, plus `account` if signed in |
| `PATCH /api/library/:id` | Sets `status` or `journal`, or both. Omitted fields are preserved. Send `null` to clear either field |
| `DELETE /api/library/:id` | Removes both the watch status and journal entry for one movie |
| `POST /api/library/import` | Imports up to 100 previous browser records at a time, skipping movies already saved |

Account and community routes live under `/api/library/social`. Use `POST /signup`, `POST /login` or `POST /logout` there and keep the returned cookies. To publish a written review, include `"public": true` inside the journal object while signed in. Both written journal entries and replies sent to `POST /reviews/:id` accept an optional boolean `spoiler`. Each discussion holds up to 50 replies of up to 500 characters each.

For example, send this body to `PATCH /api/library/19995` to mark Avatar watched and give it 4½ stars.

```json
{
  "status": "watched",
  "journal": { "rating": 9, "review": "Worth a rewatch.", "genres": null }
}
```

Status can be `watchlist` or `watched`. Journal ratings use integers 1–10 in half-star units, or `null` for unrated. Use `genres: null` for the movie’s default genres. For a live-only movie, include a `movie` snapshot with the matching IMDb `id`, `title` and `genres` array when saving.

## Movie data and artwork

The Express API works without credentials. It caches successful live requests in memory for 15 minutes. Search terms of two or more characters outside Watchlist, Watched and Journal go to [Cinemeta](https://v3-cinemeta.strem.io/manifest.json) through Express. If the service is offline, the local catalog, curated picks and saved snapshots remain available. The six mood tiles use resized stills from the same MetaHub backdrop service as the movie pages. Posters outside the bundled collection require a connection to [MetaHub](https://images.metahub.space/). Films without artwork display a title card.

| Endpoint | Data |
| --- | --- |
| `GET /api/movies` | Local catalog with snapshot ratings and vote counts |
| `GET /api/picks` | Curated films from the Cinemeta snapshot in `Backend/picks.json` |
| `GET /api/trending` | Current Cinemeta top movies |
| `GET /api/search?q=Anora` | Title matches, often limited to a title, ID and year |
| `GET /api/films/:id` | Details, audience rating and similar films by catalog or IMDb ID. Use `?local=1` to skip the live request |

### Audience ratings

Movie pages and cards show the public score converted to a five-star scale. Existing journal scores keep their original proportions. A vote is a numeric rating and does not require a written review. Only explicitly shared journal entries are public. Personal ratings do not change the catalog score. The API uses an IMDb score and vote total from the same local snapshot when available, then falls back to a paired TMDB score and count from the bundled catalog. A compact total appears beside the score when a matching count is available. Hover over it for the exact number of ratings. Catalog cards can show a different source or snapshot.

For personal use, you can add or refresh the optional [IMDb ratings dataset](https://developer.imdb.com/non-commercial-datasets/) before starting the server. The downloaded file stays outside Git. Run from the repository root and restart the server.

```sh
curl -fL https://datasets.imdbws.com/title.ratings.tsv.gz -o Backend/title.ratings.tsv.gz
```

### Catalog and artwork

[The catalog](../catalog) pairs film metadata in `movies.csv` with directors and cast from `credits.csv` by numeric movie ID. The ID pairs in `Backend/imdb.csv` match 4,595 local entries against the [movies metadata dataset](https://huggingface.co/datasets/amnacodes/movies_metadata). The other 208 films retain their original local metadata. Spotlight and poster images come from MetaHub and the [Dune promotional still](https://kjproulx.medium.com/dune-part-two-review-one-of-the-best-films-i-have-seen-in-years-7cba6b6390ee). Artwork belongs to the respective rights holders. Check usage permissions before public distribution.

## Accounts and community

The routes below use the prefix `/api/library/social`. A successful sign-up moves this guest’s library to the new account. Signing in keeps the existing guest library separate. The client sends `X-Tracker-User` with the expected username or `guest:` after loading the library. A mismatch returns 401 so a stale tab cannot save as another viewer. The cookie determines identity.

| Method and path | Input or result |
| --- | --- |
| `POST /signup`, `POST /login` | JSON with `username` and `password`. Returns 204 and a session cookie. |
| `POST /logout` | Revokes the current session and clears its cookie. |
| `PUT /profile` | Replace the profile using `name`, `avatar`, `cover` and optional `top` and `preferredLanguages`. |
| `GET /people`, `GET /people/:name` | Search by username prefix with `q`, or request a public profile. Use `list=followers` or `list=following` for the signed-in viewer. |
| `PUT /people/:name` | Set `follow` to true or false. |
| `GET /reviews` | Filter public reviews by `author`, `movie` or `feed=following`. Use `offset` and `limit` for pages of up to 12. |
| `POST /reviews/:id` | Set `type` to `like` or `unlike` with an optional `commentId`, `reply` with `text`, or `delete` with your own comment’s `id`. |
| `GET /groups`, `POST /groups` | List memberships or create a group with `name` and receive its invite code. |
| `GET /groups/:code`, `POST /groups/:code` | Members can read the group. Actions use `type` with `join`, `leave`, `chat` with `text`, or `add` or `remove` with a `movie` ID. |

## Movie Night

Guests and members can play. Use separate cookies for separate players. Start a room with `POST /api/library/nights` and a body such as `{"name":"Host","favorites":[157336]}`. The 201 response includes the room code.

Poll `GET /api/library/nights/:code` for the current phase and send actions to the same URL with POST.

| Action | Example JSON |
| --- | --- |
| Join an open lobby | `{"type":"join","name":"Friend","favorites":["tt3783958"]}` |
| Start a round as host | `{"type":"start","minutes":120}` |
| Vote in shortlist order | `{"type":"vote","round":1,"votes":["love","yes","pass","yes","pass"]}` |
| Reopen the lobby as host | `{"type":"lobby"}` |
| Remove a non-host player in the lobby | `{"type":"remove","index":1}` |

Use the current round number and one vote per suggested film. Runtime limits are 0 (any), 90, 120 or 150 minutes. Each room update checks the prior revision. On a 409 conflict, reload the room before acting again. Individual ballots stay on the server. Results appear when everyone has voted.

## Response codes

Invalid input returns 400, a missing or stale identity 401, a host-only action by another player 403, and an unavailable resource 404. A duplicate username or conflicting room update returns 409. Sign-in and sign-up share a limit of 30 attempts per IP per five-minute window, followed by 429. Live provider failures can return 502. Database unavailability returns 503 for library operations.
