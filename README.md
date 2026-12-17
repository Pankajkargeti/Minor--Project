# Movie Tracker

**Movie Tracker** lets you discover films, publish reviews, discuss them with other viewers and follow people whose taste you like. Keep a private watchlist and journal, or use Movie Night to choose a film with friends.

## Public reviews and profiles

Open **Community** → [Reviews](http://127.0.0.1:3050/?social=feed) for the latest reviews. Anyone can read public reviews and comments, search **People** by username and open profiles from names on reviews or comments. Select **Reviews** beside a movie’s rating to jump to its discussion.

- **Sign in** or **Create account** to post, like reviews and comments, or follow people. Usernames use 2–24 letters, numbers or underscores and ignore case. Passwords are 6–128 characters. There’s no email or password recovery, so save your password.
- Creating an account moves this browser’s guest library into the new account. Signing in to an existing account keeps guest movies separate. Sign out to return to guest mode.
- **Write a review** lets you pick a film. New written reviews from signed-in accounts default to public, including any star rating you add. Clear the sharing checkbox before saving for a private journal entry. Existing private reviews, guest entries and standalone star ratings stay private. Making a review private or deleting it clears its likes and comments.
- Open a discussion to see the latest four replies. **Show earlier comments** reveals older messages. Add emoji or mark a reply as a spoiler using the crossed-eye button. The review editor also has a **Contains spoilers** checkbox. Readers choose when to reveal the text. Spoiler warnings hide text on screen but do not restrict access to public posts.
- The 24 Popular Picks include 101 short **Critic summaries** in [critics.json](frontend/src/critics.json). Each links to its source. They are curated and bundled with the site, kept separate from member posts, ratings and counts. A selection appears in Community when there are no member reviews.
- You can remove your own comments. **Following** shows reviews from accounts you follow. Open **My profile** to copy your public link or select your follower or following count to see the list.
- **Groups** lets you create a persistent group, copy its invite and share a watchlist and chat. Anyone signed in with the link or code can join, so keep invites within your circle. Up to 50 members can add or remove catalog movies and see the latest 100 messages. Leaving removes access. The last person to leave closes the group.

## Movie Night

1. Open your avatar and choose **My Top 4**. Add up to four favorites in order from the bundled catalog and curated picks. **Copy link** shares a snapshot of your name and those movie IDs. Anyone with the link can open the films and save them to their own watchlist. The link keeps the original picks even if you edit your profile later.
2. Open **Community** → **Movie Night**. Select **Start a room** to host or **Join with a code** to enter an invite code or link. Use your Top 4 or choose one to four films just for this room. Create a room and share its link or code. Each of 2–8 people needs a separate browser profile or device. Room members see each other's display names, picks and submission status.
3. The host can set a runtime limit and start the vote. Each round contains up to five new titles. The app skips the group’s chosen favorites, earlier rounds and anything anyone in the room has marked watched or rated.
4. Choose **Love it**, **I’d watch** or **Pass** for each film. Review your choices, select any film to change your vote, then choose **Submit votes**. When everyone finishes, one pass eliminates a film. Among unanimous choices, the most **Love it** votes wins. The original shortlist ranking breaks ties. If every film gets a pass, the host can start a fresh round. Reopen the lobby to change players and discard the current ballot.

The shortlist compares genres, selected story themes, directors and cast with each player’s closest favorite. It favors movies connected to more players, then weighs the weakest match, a capped group average and audience scores. This gives each player equal weight whether they brought one favorite or four. The result shows the connections found for the winner. Recommendations are estimates. Final agreement comes from the vote.

Rooms use the current guest or account identity. Stay signed in with the same identity during a game. The server checks watch history without sending a member’s library or individual ballot to other players. Room records include votes and expire after 24 hours via a MongoDB TTL index on `nights.expiresAt`. Treat invites as private. Anyone with a link or code can join an open lobby. In small groups, aggregate results can still let someone infer a vote.

### Classroom demo

Open [Movie Night](http://127.0.0.1:3050/?night) in a normal browser window. Select **Start a room**, choose *Interstellar*, create a room and open its invite in a private window on the same computer. Choose *La La Land* there and join. Start voting in the first window. Give one film a **Love it** and a **Pass** across the two windows, then give another two **I’d watch** votes. Pass on the remaining titles. The second film wins because both people accepted it. Show the connections to each favorite and try another round to demonstrate that suggestions change.

Local links only work on the computer running the server. For a group using separate phones, use the same deployed site on every device.

## Discover and track

Discover films through a spotlight carousel, curated picks, a live trending feed and a catalog of 4,803 movies. Press `/` to search. Select a poster or **More Info** to open a full movie page. Each page has its own URL, such as [Dune: Part Two](http://127.0.0.1:3050/movie/tt15239678). See the audience rating, synopsis, credits and release information, open a trailer when available, or mark a film as watched. The bookmark on each card saves a film directly. Watchlist and Watched are mutually exclusive. Select an active status again to remove the film from your library.

In **Discover**, combine a mood, original language and maximum runtime to narrow the bundled catalog and curated picks. Mood matches use genres. **Surprise me** (shortcut **S**) spins through a strip of decorative posters and lands on a film that matches your filters. It skips watched and rated films and favors well-rated titles. Save the result to your watchlist or use **Roll again** for a different pick. Reduced motion skips the spin. **Double feature** pairs unseen, unrated films from the catalog and shows their combined runtime. **New pair** rotates genres and favors films from different decades or languages. It avoids the last 100 pairs in this tab while enough eligible movies remain.

Open **Discover → Preferences** to choose several original languages, such as Hindi and Korean. Popular Picks, themed shelves, mood results and Browse’s **For you** order mix those films into the first page while keeping all languages available. **Surprise me** also considers your choices. Use **Any language** to filter to a single language for one search. Trending Now, Top Rated and title searches keep their usual order. Preferences stay private and sync with your account, or stay in this browser for guests. Choose **Clear all** and **Save** to reset them.

Swipe the spotlight or use the arrow keys. Press `F` to view its artwork, `S` for a surprise pick or `?` to see all shortcuts.

**More like this** links to up to six films from the bundled catalog and curated picks. The app compares genres, story keywords, filmmakers, cast and series titles, with smaller weights for year, audience rating and popularity. This works without the optional Python service. Use Back to return to your previous film or filtered list.

Select **Rate & review** on the spotlight or in a movie’s details to give it ½ to 5 stars in half-star steps, write up to 2,000 characters, or both. Genres are read-only. Previously saved genre choices still apply to your journal and filters. The genre shortcuts at the end of Discover open Browse with a genre selected.

**Genre mix** estimates percentages by counting each genre on the film and its occurrences in the related films. Use the info icon for the calculation. Select a segment or label to pin its percentage, then choose **Explore** to browse the genre. The director timeline links to nearby releases by the same directors when available.

**Library** brings Watchlist, Watched and Journal together. **Journal** shows your entries, most recently edited first. Search titles or review text, sort by **My rating**, or use the pencil to edit or delete an entry. Your scores and reviews are independent of catalog scores and watch status. Removing a movie from a list keeps its journal entry.

Browse supports genre, year, title and rating controls. Discover’s Top Rated collection includes local titles with at least 500 votes. Select the avatar to open your profile. **Edit profile** lets you choose a display name, an illustrated avatar or your own photo, and a film cover. Photos are cropped to a square and resized to 256 pixels. Guest profiles and Top 4 stay in the browser. Signed-in profiles sync to the account. Your username, display name, avatar and cover are visible to others. Your Top 4 stays private until you choose to share it.

The profile counts known runtimes once per watched title and shows how many genres, original languages and release decades you’ve watched. Select a genre to open the matching watched films. Select the review count or a rating bar to open matching journal entries. The poster row shows up to five films you rated at least four stars, with recently edited entries first for tied scores.

## Hosted demo

Open [Movie Tracker on Vercel](https://movie-tracker-demo.vercel.app). The React app and Express API share one hostname. The online library uses MongoDB Atlas, separate from the local database. Each guest browser or signed-in account has its own library. Use sample data for demonstrations.

To show database activity, open MongoDB Compass and select the relevant connection, then **movie_tracker → library → Documents**. Add a film on the matching website, click Refresh in Compass and filter by movie ID, for example `{ "movieId": 19995 }` for Avatar. Avoid displaying connection strings or other visitors’ private reviews.

- For the hosted site, use the Atlas connection.
- For the local site, start the app first and connect to `mongodb://127.0.0.1:57570/movie_tracker`. Set `MONGO_PORT` to override the local database port.

### Deployment

The Vercel project uses `vercel.json` to build the client and generate a JSON catalog from the CSV files once per deployment. `api/index.js` runs the Express routers and reuses the MongoDB client. Set `MONGODB_URI` in the project's production environment via the MongoDB Atlas integration. Keep credentials out of the client and Git. Local database files and the optional personal IMDb snapshot are excluded from uploads.

To publish changes from the linked checkout, run `npm run check` followed by `npx vercel --prod`. A local edit does not automatically update the public site.

## Run locally

Use Node.js 22.14 or newer and npm. Run these commands at the repository root.

```sh
npm ci
npm run dev
```

Open [Movie Tracker](http://127.0.0.1:3050). The Express server and Vite share one port. Set `PORT` to override 3050.

The first run downloads a MongoDB server binary and needs internet access. The app starts MongoDB on loopback and stores the library in `data/mongodb/` using WiredTiger. Both start commands use the same directory. Run one app instance at a time with this default configuration.

**Guests should keep their browser cookie.** Movie Tracker gives each guest browser profile a separate library. A random HTTP-only cookie identifies it. The cookie renews for one year when you use the library. Clearing it, switching hostnames or letting it expire cuts off access to that library. Accounts use a separate HTTP-only session cookie valid for 30 days. Sign in again to recover access after it expires.

Open the app at the original address in the same browser to import previous local storage saves. The first successful import copies your lists, journal entries, timestamps and movie snapshots to MongoDB. It leaves the original keys as a backup. New changes go to MongoDB. Numeric catalog IDs and IMDb IDs for live-only titles stay the same.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the catalog, API and library tests with an isolated temporary MongoDB instance |
| `npm run build` | Build the React client into `frontend/dist` |
| `npm start` | Serve the built client and API on loopback |
| `npm run check` | Run tests and build the client |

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

## Project layout

- `frontend/` contains the React interface and library state.
- `Backend/` serves the app, movie API and MongoDB library API. `GET /api/movies` returns the bundled catalog in descending vote-count order.
- `ML_Model/movies.csv` is the original project’s static movie snapshot. Live search and trends supplement the snapshot. Keep IDs stable when refreshing it.
- `Movie_Python/` and the notebooks in `ML_Model/` support the original recommendation experiment. The tracker runs independently of Python and external movie API keys.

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

`ML_Model/credits.csv` supplies local director and cast information. The ID pairs in `Backend/imdb.csv` match 4,595 local entries against the [movies metadata dataset](https://huggingface.co/datasets/amnacodes/movies_metadata). The other 208 films retain their original local metadata. Spotlight and poster images come from MetaHub and the [Dune promotional still](https://kjproulx.medium.com/dune-part-two-review-one-of-the-best-films-i-have-seen-in-years-7cba6b6390ee). Artwork belongs to the respective rights holders. Check usage permissions before public distribution.

## Optional Python recommendations

The legacy `GET /api/movies/:movieName` endpoint accepts an exact title. With recommendations disabled it returns 503 for a known title. The tracker UI does not call this endpoint.

1. Generate `movie_dict.pkl` and `similarity.pkl` locally using `ML_Model/Movie_Recomender.ipynb` and the supplied CSVs. The notebook uses pandas, NumPy, NLTK and scikit-learn. Only load trusted pickle files.
2. Place the two generated files in `Movie_Python/`. From that directory run the following with Python 3.12.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
export DJANGO_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(64))')"
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

3. In another terminal at the repository root, start the tracker with `RECOMMENDER_URL=http://127.0.0.1:8000 npm run dev`.

Keep credentials, generated models and local databases out of Git. The test suite uses a local stand-in for the recommendation service.
