# Movie Tracker

Discover films through a spotlight carousel, curated picks, a live trending feed and a catalog of 4,803 movies. Press `/` to search. Select a poster to see details, open a trailer when available, or mark a film as watched. The bookmark on each card saves a film directly. Watchlist and Watched are mutually exclusive. Select an active status again to remove the film from your library.

Browse supports genre, year, title and rating controls. Discover’s Top Rated collection includes local titles with at least 500 votes. Select the landscape avatar for viewing stats. Total time counts known runtimes once per watched title.

## Run locally

Use Node.js 22.14 or newer and npm. Run these commands at the repository root.

```sh
npm ci
npm run dev
```

Open [Movie Tracker](http://127.0.0.1:3050). The Express server and Vite share one port. Set `PORT` to override 3050.

Lists and snapshots of saved films live in browser local storage. Existing numeric IDs are preserved. Live-only titles use IMDb IDs. Use the same browser, hostname and port to return to your lists. Clearing site data removes them. There is no account sync.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the catalog, API and library tests |
| `npm run build` | Build the React client into `frontend/dist` |
| `npm start` | Serve the built client and API on loopback |
| `npm run check` | Run tests and build the client |

## Project layout

- `frontend/` contains the React interface and library state.
- `Backend/` serves the app and the movie API. `GET /api/movies` returns the bundled catalog in descending vote-count order.
- `ML_Model/movies.csv` is the original project’s static movie snapshot. Live search and trends supplement the snapshot. Keep IDs stable when refreshing it.
- `Movie_Python/` and the notebooks in `ML_Model/` support the original recommendation experiment. The tracker runs independently of Python, MongoDB and external API keys.

## Movie data and artwork

The Express API works without credentials. It caches successful live requests in memory for 15 minutes. Search terms of two or more characters outside Watchlist and Watched go to [Cinemeta](https://v3-cinemeta.strem.io/manifest.json) through Express. If the service is offline, the local catalog, curated picks and saved snapshots remain available. Posters outside the bundled collection require a connection to [MetaHub](https://images.metahub.space/). Films without artwork display a title card.

| Endpoint | Data |
| --- | --- |
| `GET /api/movies` | Local catalog with snapshot ratings and vote counts |
| `GET /api/picks` | Curated films from the Cinemeta snapshot in `Backend/picks.json` |
| `GET /api/trending` | Current Cinemeta top movies |
| `GET /api/search?q=Anora` | Title matches, often limited to a title, ID and year |
| `GET /api/films/:id` | Details for a numeric catalog ID or IMDb ID, with local fallback |

Live ratings come from Cinemeta’s IMDb field and may differ from the original TMDB snapshot. The ID pairs in `Backend/imdb.csv` match 4,595 local entries against the [movies metadata dataset](https://huggingface.co/datasets/amnacodes/movies_metadata). The other 208 films retain their original local metadata. Spotlight and poster images come from MetaHub and the [Dune promotional still](https://kjproulx.medium.com/dune-part-two-review-one-of-the-best-films-i-have-seen-in-years-7cba6b6390ee). Artwork belongs to the respective rights holders. Check usage permissions before public distribution.

## Optional recommendations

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
