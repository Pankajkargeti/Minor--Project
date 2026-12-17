# Using Movie Tracker

[Home](https://movie-tracker-demo.vercel.app) · [Project README](../README.md)

## Public reviews and profiles

Open **Community** → [Reviews](https://movie-tracker-demo.vercel.app/?social=feed) for the latest reviews. Anyone can read public reviews and comments, search **People** by username and open profiles from names on reviews or comments. Select **Reviews** beside a movie’s rating to jump to its discussion.

- **Sign in** or **Create account** to post, like reviews and comments, or follow people. Usernames use 2–24 letters, numbers or underscores and ignore case. Passwords are 6–128 characters. There’s no email or password recovery, so save your password.
- Creating an account moves this browser’s guest library into the new account. Signing in to an existing account keeps guest movies separate. Sign out to return to guest mode.
- **Write a review** lets you pick a film. New written reviews from signed-in accounts default to public, including any star rating you add. Clear the sharing checkbox before saving for a private journal entry. Existing private reviews, guest entries and standalone star ratings stay private. Making a review private or deleting it clears its likes and comments.
- Open a discussion to see the latest four replies. **Show earlier comments** reveals older messages. Add emoji or mark a reply as a spoiler using the crossed-eye button. The review editor also has a **Contains spoilers** checkbox. Readers choose when to reveal the text. Spoiler warnings hide text on screen but do not restrict access to public posts.
- The 24 Popular Picks include 101 short **Critic summaries** in [critics.json](../frontend/src/critics.json). Each links to its source. They are curated and bundled with the site, kept separate from member posts, ratings and counts. A selection appears in Community when there are no member reviews.
- You can remove your own comments. **Following** shows reviews from accounts you follow. Open **My profile** to copy your public link or select your follower or following count to see the list.
- **Groups** lets you create a persistent group, copy its invite and share a watchlist and chat. Anyone signed in with the link or code can join, so keep invites within your circle. Up to 50 members can add or remove catalog movies and see the latest 100 messages. Leaving removes access. The last person to leave closes the group.

## Movie Night

1. Open your avatar and choose **My Top 4**. Add up to four favorites in order from the bundled catalog and curated picks. **Copy link** shares a snapshot of your name and those movie IDs. Anyone with the link can open the films and save them to their own watchlist. The link keeps the original picks even if you edit your profile later.
2. Open **Community** → **Movie Night**. Select **Start a room** to host or **Join with a code** to enter an invite code or link. Use your Top 4 or choose one to four films just for this room. Create a room and share its link or code. Each of 2–8 people needs a separate browser profile or device. Room members see each other's display names, picks and submission status.
3. The host can set a runtime limit and start the vote. Each round contains up to five new titles. The app skips the group’s chosen favorites, earlier rounds and anything anyone in the room has marked watched or rated.
4. Choose **Love it**, **I’d watch** or **Pass** for each film. Review your choices, select any film to change your vote, then choose **Submit votes**. When everyone finishes, one pass eliminates a film. Among unanimous choices, the most **Love it** votes wins. The original shortlist ranking breaks ties. If every film gets a pass, the host can start a fresh round. Reopen the lobby to change players and discard the current ballot.

The shortlist compares genres, selected story themes, directors and cast with each player’s closest favorite. It favors movies connected to more players, then weighs the weakest match, a capped group average and audience scores. This gives each player equal weight whether they brought one favorite or four. The result shows the connections found for the winner. Recommendations are estimates. Final agreement comes from the vote.

Rooms use the current guest or account identity. Stay signed in with the same identity during a game. The server checks watch history without sending a member’s library or individual ballot to other players. Room records include votes and expire after 24 hours via a MongoDB TTL index on `nights.expiresAt`. Treat invites as private. Anyone with a link or code can join an open lobby. In small groups, aggregate results can still let someone infer a vote.

### Classroom demo

Open [Movie Night](https://movie-tracker-demo.vercel.app/?night) in a normal browser window. Select **Start a room**, choose *Interstellar*, create a room and open its invite in a private window on the same computer. Choose *La La Land* there and join. Start voting in the first window. Give one film a **Love it** and a **Pass** across the two windows, then give another two **I’d watch** votes. Pass on the remaining titles. The second film wins because both people accepted it. Show the connections to each favorite and try another round to demonstrate that suggestions change.

For local testing, open both windows on the computer running the server. For separate phones, use the same deployed site on each device.

## Discover and track

Discover films through a spotlight carousel, curated picks, a live trending feed and a catalog of 4,803 movies. Press `/` to search. Select a poster or **More Info** to open a full movie page. Each page has its own URL, such as [Dune: Part Two](https://movie-tracker-demo.vercel.app/movie/tt15239678). See the audience rating, synopsis, credits and release information, open a trailer when available, or mark a film as watched. The bookmark on each card saves a film directly. Watchlist and Watched are mutually exclusive. Select an active status again to remove the film from your library.

In **Discover**, combine a mood, original language and maximum runtime to narrow the bundled catalog and curated picks. Mood matches use genres. **Surprise me** (shortcut **S**) spins through a strip of decorative posters and lands on a film that matches your filters. It skips watched and rated films and favors well-rated titles. Save the result to your watchlist or use **Roll again** for a different pick. Reduced motion skips the spin. **Double feature** pairs unseen, unrated films from the catalog and shows their combined runtime. **New pair** rotates genres and favors films from different decades or languages. It avoids the last 100 pairs in this tab while enough eligible movies remain.

Open **Discover → Preferences** to choose several original languages, such as Hindi and Korean. Popular Picks, themed shelves, mood results and Browse’s **For you** order mix those films into the first page while keeping all languages available. **Surprise me** also considers your choices. Use **Any language** to filter to a single language for one search. Trending Now, Top Rated and title searches keep their usual order. Preferences stay private and sync with your account, or stay in this browser for guests. Choose **Clear all** and **Save** to reset them.

Swipe the spotlight or use the arrow keys. Press `F` to view its artwork, `S` for a surprise pick or `?` to see all shortcuts.

**More like this** links to up to six films from the bundled catalog and curated picks. The app compares genres, story keywords, filmmakers, cast and series titles, with smaller weights for year, audience rating and popularity. This works without the optional Python service. Use Back to return to your previous film or filtered list.

Select **Rate & review** on the spotlight or in a movie’s details to give it ½ to 5 stars in half-star steps, write up to 2,000 characters, or both. Genres are read-only. Previously saved genre choices still apply to your journal and filters. The genre shortcuts at the end of Discover open Browse with a genre selected.

**Genre mix** estimates percentages by counting each genre on the film and its occurrences in the related films. Use the info icon for the calculation. Select a segment or label to pin its percentage, then choose **Explore** to browse the genre. The director timeline links to nearby releases by the same directors when available.

**Library** brings Watchlist, Watched and Journal together. **Journal** shows your entries, most recently edited first. Search titles or review text, sort by **My rating**, or use the pencil to edit or delete an entry. Your scores and reviews are independent of catalog scores and watch status. Removing a movie from a list keeps its journal entry.

Browse can filter by genre and sort by year, title or rating. Discover’s Top Rated collection includes local titles with at least 500 votes. Select the avatar to open your profile. **Edit profile** lets you choose a display name, an illustrated avatar or your own photo, and a film cover. Photos are cropped to a square and resized to 256 pixels. Guest profiles and Top 4 stay in the browser. Signed-in profiles sync to the account. Your username, display name, avatar and cover are visible to others. Your Top 4 stays private until you choose to share it.

The profile counts known runtimes once per watched title and shows how many genres, original languages and release decades you’ve watched. Select a genre to open the matching watched films. Select the review count or a rating bar to open matching journal entries. The poster row shows up to five films you rated at least four stars, with recently edited entries first for tied scores.
