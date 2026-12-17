# Row Seven

[Open Row Seven](https://rowseven.vercel.app) · [Start a Movie Night](https://rowseven.vercel.app/?night) · [User guide](docs/GUIDE.md) · [Build status](https://github.com/Pankajkargeti/Minor--Project/actions/workflows/check.yml)

Row Seven is a film journal and a way to choose a movie together. Keep a watchlist, rate films in half-star increments, and publish reviews when you want to join the conversation.

**Movie Night** lets 2–8 people bring up to four favorites each. The server skips films anyone has watched or rated and suggests up to five titles. Players vote privately. One pass rules a film out, and the most “Love it” votes decide between the remaining films.

## Quick start

Use Node.js 22.14 or newer and npm. The first run downloads a MongoDB binary. No API keys or separate database installation are required.

```sh
git clone https://github.com/Pankajkargeti/Minor--Project.git
cd Minor--Project
npm ci
npm run dev
```

Open [127.0.0.1:3050](http://127.0.0.1:3050). The server keeps local records in `data/mongodb/`. See [configuration](.env.example) for ports and external database settings.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Node test suite with isolated databases |
| `npm run check` | Run tests, generate the catalog, build the client and load the Vercel entry point |
| `npm run build` then `npm start` | Serve the production client locally |
| `npm run smoke` | Check a running local server with a temporary guest entry and remove it |

## Architecture

[React](frontend/src) calls the [Express API](Backend) on the same host. The [catalog](catalog) contains 4,803 films and their credits. Cinemeta adds live search and trending titles. MongoDB stores libraries, accounts, groups and voting rooms. Vercel serves the built client and the [API function](api/index.js).

The live site ranks [related films](Backend/similar.js) and [group suggestions](Backend/match.js) in JavaScript. The [optional Python experiment](experiments/recommender) compares film descriptions and credits using cosine similarity. It runs independently of the deployed site.

## Privacy

Guests need their original browser cookie to open their library. Creating an account transfers the guest library. Signing in to an existing account keeps it separate. New written reviews by signed-in users default to public. Uncheck sharing to keep a note private. Standalone star ratings stay private.

## Documentation

- [User guide](docs/GUIDE.md) covers discovery, journals, reviews, groups and voting.
- [API reference](docs/API.md) describes requests, data sources and artwork credits.
- [Operations](docs/OPERATIONS.md) covers configuration, deployment and recovery.
