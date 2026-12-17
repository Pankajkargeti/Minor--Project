import pandas as pd
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .config import movie_dict, similarity

# The matrix uses row positions. Older notebook exports can have gaps in the index.
movies = pd.DataFrame(movie_dict).reset_index(drop=True)
movie_ids = movies["movie_id"].astype(int).tolist()
positions = {movie_id: index for index, movie_id in enumerate(movie_ids)}


@api_view(["GET"])
def recommended(request, movie_id):
    index = positions.get(movie_id)
    if index is None:
        return Response({"error": "Movie not found"}, status=404)

    scores = similarity[index]
    # Equal scores can place another movie first. Always exclude by ID.
    candidates = (i for i in range(len(movie_ids)) if movie_ids[i] != movie_id)
    ranked = sorted(candidates, key=lambda i: scores[i], reverse=True)
    return Response({"recommended_movies": [movie_ids[i] for i in ranked[:6]]})
