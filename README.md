# Movie Tracker

[Open the live site](https://movie-tracker-demo.vercel.app) · [Try Movie Night](https://movie-tracker-demo.vercel.app/?night) · [Read the short handover](HANDOVER.md) · [One-page PDF](output/pdf/Movie-Tracker-Handover.pdf)

Movie Tracker helps you find a film, remember what you watched and choose something with friends. Start as a guest, save a title to your watchlist, or mark it watched and give it a half-star rating. Create an account to sync your library across devices, publish reviews and join groups.

## What to try

| Goal | Where to go |
| --- | --- |
| Find a film that fits tonight | **Discover** filters by mood, language and runtime. Try **Surprise me** or a double feature. |
| See why two films are related | Open [Dune: Part Two](https://movie-tracker-demo.vercel.app/movie/tt15239678) and explore the genre mix, director timeline and related films. |
| Keep a viewing history | **Library** groups Watchlist, Watched and Journal. The profile shows time watched and rating patterns. |
| Discuss a film | **Community → Reviews** has public posts, spoiler controls, comments and follows. Groups have a shared watchlist and chat. |
| Pick a movie together | **Community → Movie Night** lets 2–8 viewers bring favorites and vote privately. One pass removes a film from consideration. |

**Privacy tip** — Guest journal entries and standalone ratings stay private. New written reviews from signed-in accounts default to public. Clear the sharing checkbox to save a private note. There is no email or password recovery.

## Run locally

Use Node.js 22.14 or newer and npm. The version in [`.nvmrc`](.nvmrc) matches the Node CI job. Run these commands from the repository root.

```sh
git clone https://github.com/Pankajkargeti/Minor--Project.git
cd Minor--Project
npm ci
npm run dev
```

Open [127.0.0.1:3050](http://127.0.0.1:3050). The first run downloads MongoDB and requires internet access. Express starts a local database on loopback and keeps the files in `data/mongodb/`. No Atlas account, API key or Python installation is needed for the main app. [Environment settings](.env.example) are optional.

| Command | Purpose |
| --- | --- |
| `npm test` | Run Node tests using isolated temporary databases and simulated external services |
| `npm run build` then `npm start` | Build and serve the production client locally |
| `npm run check` | Test, generate the deployment catalog, build React and load the serverless API |
| `npm run smoke` | Check a running local app using a temporary guest entry, then delete the entry |

## How it fits together

The React client calls Express on the same host. Express serves a catalog of 4,803 movies and supplements it with live Cinemeta search and trends. MongoDB stores each viewer’s library, account data and group activity. Vercel serves the production client and API, with MongoDB Atlas for storage. The live recommendation features use JavaScript. A separate Django experiment reproduces the original text similarity approach.

```mermaid
flowchart LR
  UI["React client"] -->|HTTP| API["Express API"]
  API --> DB[("MongoDB")]
  API --> Catalog["Bundled catalog and picks"]
  API --> Live["Cinemeta"]
  API -. Optional local route .-> Model["Django and scikit-learn model"]
```

## Project guide

| File | What it covers |
| --- | --- |
| [Handover](HANDOVER.md) | A plain-language project explanation and a two-minute demo |
| [User guide](docs/GUIDE.md) | Discovery, sharing, profiles, groups and Movie Night rules |
| [Backend reference](docs/API.md) | Routes, request examples, storage, data sources and artwork credits |
| [Operations](docs/OPERATIONS.md) | Local setup, database checks, deployment, recovery and troubleshooting |
| [Python experiment](ML_Model/Readme.md) | Build the optional model, run Django and test the integration |

The client lives in [frontend/src](frontend/src). [Backend](Backend) contains the shared routers, matching algorithms and local server. [api/index.js](api/index.js) is the Vercel entry point. [GitHub Actions](.github/workflows/check.yml) checks both the app and the optional model on pushes and pull requests. Production deployment is a separate step.
