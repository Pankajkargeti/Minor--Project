# Movie Tracker in two minutes

[Live site](https://movie-tracker-demo.vercel.app) · [GitHub](https://github.com/Pankajkargeti/Minor--Project) · [Maintenance guide](docs/OPERATIONS.md)

## How I’d explain it

“We built Movie Tracker to solve two everyday problems. I forget which films I planned to watch, and my friends and I spend too long picking one. The app gives me a watchlist and journal, then uses everyone’s favorites to suggest a movie we can agree on.”

## What happens when I click Watchlist?

React draws the screen and sends the movie ID to our Express server. Express checks the request, identifies the guest or signed-in account using a cookie and saves the film in MongoDB. Refreshing the page reads it back. The same movie can appear in many people’s libraries, but only once per viewer.

We keep 4,803 films in a bundled catalog so a live search outage still leaves movies to browse. Cinemeta adds current results. Vercel runs the website and API. MongoDB Atlas keeps the online records when we redeploy.

## How do recommendations work?

**More like this** compares genres, themes, directors, cast and other film details. **Movie Night** looks for a match for each person, skips watched and rated films, and proposes up to five options. One “Pass” eliminates a film. The remaining title with the most “Love it” votes wins. The shortlist order breaks ties.

The live app uses JavaScript scoring. Our separate Python experiment turns film descriptions and credits into word counts and compares them using cosine similarity. You can demonstrate the site without running Python.

## My demo

1. Search for *Interstellar*. Save it, reload and show **Library → Watchlist**.
2. Mark it watched, give it 4½ stars and open **Journal**. Show how the profile counts viewing time.
3. Open [Movie Night](https://movie-tracker-demo.vercel.app/?night) in a normal window and invite a private window. Choose *Interstellar* and *La La Land*. Both accept one suggestion and pass on the others. Show the winner and its connections.

**Remember** — Use sample data. New signed-in written reviews default to public. Guests need their original cookie, and accounts have no password reset. GitHub stores the code. Database records and passwords stay out of the repository.
