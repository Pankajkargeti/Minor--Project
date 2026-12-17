# Optional Python recommendations

[Project README](../../README.md) · [Model walkthrough](similarity.ipynb) · [Reproducible build](build_model.py)

The deployed app uses the JavaScript algorithms in [similar.js](../../Backend/similar.js) and [match.js](../../Backend/match.js). This experiment lets you compare those results with a text-based model through the local Express server.

## Build and test

Run the following from the repository root with Python 3.12. Building replaces the two generated model files in `experiments/recommender/service/`. Keep the matching pair together and only load pickle files you trust.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r experiments/recommender/requirements.txt
python experiments/recommender/build_model.py
export DJANGO_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(64))')"
cd experiments/recommender/service
python manage.py check
python manage.py test movie_api
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

In a second terminal at the project root, after `npm ci`, start Express with the integration enabled. Stop any existing Row Seven server first.

```sh
RECOMMENDER_URL=http://127.0.0.1:8000 npm run dev
```

Open [Django’s result for Avatar](http://127.0.0.1:8000/api/recommended/19995/) to see six IDs. [The Express route](http://127.0.0.1:3050/api/movies/Avatar) resolves those IDs to catalog records. It expects an exact title and returns 503 when the integration is disabled. An unknown title returns 404.

## What the model compares

1. Join `movies.csv` and `credits.csv` by numeric ID. Two different movies can have the same title.
2. Combine the synopsis, genres, keywords, first three cast names and first director. Remove spaces within names and reduce words to stems.
3. Count terms using a vocabulary of up to 5,000 features, excluding common English words.
4. Calculate cosine similarity for every pair of movies. A higher score means their term counts point in a similar direction.
5. Write the metadata to `movie_dict.pkl` and the score matrix to `similarity.pkl`. Django ranks a row and excludes the requested film by ID.

This uses film metadata only. It cannot learn from a viewer’s watch history. Matrix size grows with the square of the catalog size. Rebuild both files and restart Django after changing the source data.

The [walkthrough](similarity.ipynb) uses the generated files to inspect one movie and its nearest neighbors. Open it in a Jupyter environment with the same dependencies after the build. Run it only with model files you generated yourself.
