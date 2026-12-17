# Running and maintaining Row Seven

[Project README](../README.md) · [Backend reference](API.md) · [Live site](https://rowseven.vercel.app) · [CI history](https://github.com/Pankajkargeti/Minor--Project/actions)

## Environments

| Setting | Local checkout | Production |
| --- | --- | --- |
| Web and API | Express on `127.0.0.1:3050` | Vercel project `rowseven`, function region `bom1` |
| Database | A local MongoDB process using `data/mongodb/` | Atlas database `movie_tracker` |
| Catalog | [catalog.js](../Backend/catalog.js) parses the CSVs at startup | [build-catalog.js](../Backend/build-catalog.js) prepares JSON once during the build |
| Entry point | [Server.js](../Backend/Server.js) | [api/index.js](../api/index.js) and [vercel.json](../vercel.json) |

Use `npm ci` and `npm run dev` at the root. For the built app, use `npm run build` followed by `npm start`. Run one server at a time against the default data directory. Stop with Ctrl+C to let the server close MongoDB.

Copy [the sample file](../.env.example) to `.env` only when changing settings. `PORT` changes the HTTP port. `MONGO_PORT` changes the managed database port, normally 57570. A local `MONGODB_URI` selects an existing database instead, so include the database name. `RECOMMENDER_URL` enables the [optional local experiment](../ML_Model/Readme.md).

Keep the production `MONGODB_URI` in Vercel’s Production environment. The function selects `movie_tracker` explicitly and reuses a client with a pool of up to five connections per instance. Keep credentials, cookies, local database files, generated models and the optional personal IMDb snapshot out of Git and deployment uploads.

## Changing addresses

Share [rowseven.vercel.app](https://rowseven.vercel.app). The previous Vercel address remains available for existing bookmarks and guest libraries. Both addresses use the same Atlas database. Sign in again on the new address to see an existing account. A guest who wants to move a library can create an account on the original address, then sign in on the new one. Guest profile settings and preferences stay in the original browser storage.

## Database checks

The [collection setup](../Backend/collections.js) creates missing indexes on startup or the first hosted library request. The database user needs read, write and index creation privileges.

| Collection | Contents and important indexes |
| --- | --- |
| `library` | A unique pair of owner and movie ID, a movie snapshot, list status and optional journal. Public feed and movie-specific indexes support reviews. |
| `users` | Lowercase username as ID, salt, password hash, profile and indexed following list |
| `sessions` | Hashed session token, username and 30-day expiry |
| `authAttempts` | Temporary sign-up and login counters with an expiry index |
| `groups` | Indexed membership, shared movie IDs and the latest 100 messages |
| `nights` | Members, revisions, shortlist and votes. Each room expires after 24 hours. |

MongoDB deletes expired rows asynchronously. The API checks session and room expiry before granting access. The guest cookie renews for one year. Removing it loses access to that guest library. It does not delete the database rows. A guest profile stays in browser storage. Previous local storage saves import in batches, keeping the old keys as a backup.

To inspect a local demo, start the app and connect Compass to `mongodb://127.0.0.1:57570/movie_tracker`. Save *Avatar* in a test browser, refresh `library` and filter by `{"movieId":19995}`. Use a local test database for screen sharing. Avoid showing private records or connection strings.

## Publish a change

GitHub Actions checks the Node app and Python experiment. The linked Vercel project uses a manual release. A push to GitHub by itself does not publish the website.

1. Merge the tested branch into `main`. Use a clean checkout. On a new machine, sign in with `npx vercel login` and use `npx vercel link` to select the existing project.
2. Check the production environment has `MONGODB_URI`. Record the current working deployment URL in Vercel before replacing it.
3. Run the following from the repository root. Review the dry run before uploading. Stop if it includes secrets or local data.

```sh
git switch main
git pull --ff-only
git status --short
npm ci
npm run check
npm audit
npx vercel deploy --prod --dry
npx vercel deploy --prod
npm run smoke -- https://rowseven.vercel.app
```

The smoke check opens the home page and a film link, tests catalog data, writes a private entry under a fresh guest cookie, checks a second browser identity and deletes the test entry. It also checks the public feed, guest group restrictions and invalid room handling. It does not use your browser cookies. To check the local server, use `npm run smoke` in a second terminal.

Open the site in a browser, try a search and reload a movie URL. For a full voting check use the [two-window demo](GUIDE.md#classroom-demo). Test sign-up and public posting against a disposable local database so test profiles stay out of the public directory.

## Recovery and troubleshooting

- **A bad release** — In Vercel, open the existing project’s Deployments, select the previous working production deployment and roll back. Repeat the smoke check. Revert or fix the source change through GitHub before publishing again. Rolling back code leaves database changes intact.
- **Catalog loads but the library fails** — Check the status of `/api/library`, Vercel function logs, Atlas availability, network access and database privileges. A production environment change needs a new deployment.
- **Local startup fails** — Check the first-run MongoDB download, disk space and the two ports. Stop any duplicate server cleanly. Preserve the data directory.
- **Search or artwork is missing** — Try `/api/films/19995?local=1`. A working local result helps distinguish a provider outage from a catalog problem.
- **Account changed** — Reload the tab and confirm the active identity before saving. New signed-in written reviews default to public. There is no password reset.
- **Data recovery** — Before a database migration, verify an available Atlas backup or take an authorized export. Test a restore into a separate database first. For a local file backup, stop the managed database before copying its whole directory. Treat backups as private. Git contains no live database backup.

## Handover checks · 18 December 2026

The clean installation passed 46 Node tests, the production build and the local smoke check. npm reported zero known vulnerabilities at the time of the check. The optional Python build processed 4,803 films, passed two Django tests and returned six recommendations through Express.

The hosted checks confirmed the Atlas connection and indexes, guest persistence and isolation, film deep links, live search, trending and a complete two-guest Movie Night vote. The temporary library entry and room were removed. Account creation, publishing, follows and group permissions were tested using isolated databases. No production backup restore was performed.
