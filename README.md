# Valtrivia

A daily Valorant trivia game in the browser. Type answers to prompts, and the rarer your answer, the more RP it scores. Your RP flies you around a globe through every Valorant map in release order, from Bind to the Protocol's hidden HQ.

- **Daily**: seven timed prompts, the same for everyone each day. Streaks unlock route colours and Team Deathmatch maps.
- **Infinity**: endless rounds, three lives, and a clock that keeps getting shorter.
- **Agent Grid**: a 3×3 board. Name an agent who fits each row and column.

## What's in here

| File | What it does |
|---|---|
| `public/index.html` | The whole game |
| `public/404.html`, `public/_headers` | Not-found page and security headers |
| `src/worker.js` | Saves scores and feedback, and works out the daily "better than X% of players" |
| `wrangler.jsonc` | Tells Cloudflare how to run all of this |
| `package.json`, `package-lock.json` | Pin the version of Cloudflare's deploy tool |

## Putting it online (Cloudflare, free plan)

**Part 1: the game**

1. Make an account at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Go to **Workers & Pages → Create application → GitHub** and pick this repo. It can stay private.
3. Set the project name to exactly `valtrivia`. It has to match `name` in `wrangler.jsonc`, or the build fails.
4. Leave the build command empty and the deploy command as `npx wrangler deploy`. Select **Save and Deploy**.
5. Open the `workers.dev` address it gives you. Every push to `main` updates the site.

**Part 2: the database for scores and feedback**

This site is already connected to its D1 database (`valtrivia-db`). To set up a new copy:

1. In the dashboard, open **D1 SQL database → Create Database** and name it `valtrivia-db`.
2. Put its ID into `d1_databases` in `wrangler.jsonc` and push. The ID isn't a password, so it's fine in this repo.
3. The tables are created the first time a score or a note is saved.

Without a database the game still works, but no scores or feedback are saved, and "better than X% of players" is an estimate. Feedback notes wait in each player's browser until the database is there.

Why it isn't automatic: the access token Cloudflare makes for GitHub builds [doesn't include D1](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), so a build can't create the database for you.

## Trying it on your own computer

Needs [Node.js](https://nodejs.org) 22 or newer. Run `npm install`, then `npm run dev`, and open the address it prints.

## Reading scores

Players never see a leaderboard. They see their own best runs and, after a daily, how many percent of players they beat (an estimate until 10 people have finished that day). To see everyone's scores, open the database's console in the dashboard.

Best Infinity runs:

```sql
SELECT p.name, s.score, s.n AS rounds, datetime(s.at / 1000, 'unixepoch') AS played_utc
FROM scores s LEFT JOIN players p ON p.pid = s.pid
WHERE s.mode = 'inf' ORDER BY s.score DESC, s.at LIMIT 100;
```

One day's daily (put your date in; for Deathmatch, use `'dm'` instead of `'daily'`):

```sql
SELECT p.name, s.score, datetime(s.at / 1000, 'unixepoch') AS played_utc
FROM scores s LEFT JOIN players p ON p.pid = s.pid
WHERE s.mode = 'daily' AND s.day = '2026-12-31' ORDER BY s.score DESC, s.at LIMIT 100;
```

- Names are random labels like "Lucky Falcon 42", so you can tell players apart. Players don't pick them.
- Stored: a scrambled random ID, that label, scores, and any feedback notes. No accounts, emails or IP addresses.
- Scores are checked for being possible, but the game runs in the player's browser, so a determined cheater can still fake one.

## Reading feedback

Players can write from the Feedback button on the main page or the box on the result screen. Notes are saved in the same database, and no page or API route shows them, so only people with access to the Cloudflare account can read them. Each player can send up to 10 notes a day.

To read the newest ones, open the database's console in the dashboard and run:

```sql
SELECT id, datetime(at / 1000, 'unixepoch') AS sent_utc, mode, day, note FROM feedback ORDER BY at DESC LIMIT 100;
```

To delete one, use its `id`:

```sql
DELETE FROM feedback WHERE id = 1;
```

## Disclaimer

Valtrivia is an unofficial, fan-made trivia game. It is not affiliated with, endorsed by, sponsored by or approved by Riot Games, Inc. or anyone officially involved in making VALORANT. VALORANT, Riot Games and all related names, characters and maps are trademarks or registered trademarks of Riot Games, Inc.
