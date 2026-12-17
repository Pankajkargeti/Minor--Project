# Movie Tracker

Search 4,803 films, filter by genre, and keep a watchlist and a watched list. Selecting one status replaces the other. Select the active status again to remove the film from your library.

## Run locally

Use Node.js 22.14 or newer and npm. Run these commands at the repository root.

```sh
npm ci
npm run dev
```

Open [Movie Tracker](http://127.0.0.1:3050). The Express server and Vite share one port. Set `PORT` to override 3050.

Lists live in browser local storage, keyed by film ID. Use the same browser, hostname and port to return to your lists. Clearing site data removes them. There is no account sync.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the catalog, API and library tests |
| `npm run build` | Build the React client into `frontend/dist` |
| `npm start` | Serve the built client and API on loopback |
| `npm run check` | Run tests and build the client |

## Project layout

- `frontend/` contains the React interface and library state.
- `Backend/` serves the app and the movie API. `GET /api/movies` returns the bundled catalog in descending vote-count order.
- `ML_Model/movies.csv` is the original project’s static movie snapshot. New releases require a catalog update. Keep IDs stable when refreshing it.
- `Movie_Python/` and the notebooks in `ML_Model/` support the original recommendation experiment. The tracker runs independently of Python, MongoDB and external API keys.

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
