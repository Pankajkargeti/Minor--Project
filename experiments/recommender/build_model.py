"""Build the optional Django recommender from the two bundled CSVs."""
import json
import pickle
from pathlib import Path

import pandas as pd
from nltk.stem import PorterStemmer
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.metrics.pairwise import cosine_similarity

ROOT = Path(__file__).resolve().parent
DATA = ROOT.parents[1] / "catalog"
OUTPUT = ROOT / "service"
stemmer = PorterStemmer()


def tags(row):
    words = row.overview.split()
    people = json.loads(row.cast)[:3]
    directors = [p for p in json.loads(row.crew) if p["job"] == "Director"]
    for group in (json.loads(row.genres), json.loads(row.keywords), people, directors[:1]):
        words.extend(item["name"].replace(" ", "") for item in group)
    return " ".join(stemmer.stem(word.lower()) for word in words)


def main():
    # Multiple films can have the same title. Match credits by numeric ID.
    movies = pd.read_csv(DATA / "movies.csv", keep_default_na=False)
    credits = pd.read_csv(DATA / "credits.csv", usecols=["movie_id", "cast", "crew"])
    films = movies.merge(credits, left_on="id", right_on="movie_id", how="left", validate="one_to_one")
    films["tags"] = [tags(row) for row in films.itertuples()]
    vectors = CountVectorizer(max_features=5000, stop_words="english").fit_transform(films["tags"])
    scores = cosine_similarity(vectors).astype("float32")
    with (OUTPUT / "movie_dict.pkl").open("wb") as output:
        pickle.dump(films[["movie_id", "title", "tags"]].to_dict(), output)
    with (OUTPUT / "similarity.pkl").open("wb") as output:
        pickle.dump(scores, output)
    print(f"Built movie_dict.pkl and similarity.pkl for {len(films)} films in {OUTPUT}")


if __name__ == "__main__":
    main()
