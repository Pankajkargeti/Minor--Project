from django.test import SimpleTestCase


class RecommendationsTest(SimpleTestCase):
    def test_known_movie_has_six_distinct_neighbors(self):
        response = self.client.get("/api/recommended/19995/", HTTP_HOST="localhost")
        self.assertEqual(response.status_code, 200)
        ids = response.json()["recommended_movies"]
        self.assertEqual(len(ids), 6)
        self.assertEqual(len(set(ids)), 6)
        self.assertNotIn(19995, ids)

    def test_unknown_movie(self):
        response = self.client.get("/api/recommended/0/", HTTP_HOST="localhost")
        self.assertEqual(response.status_code, 404)
