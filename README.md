# Valorillion

A daily Valorant trivia game in the browser. Type answers to prompts, and the rarer your answer, the more RP it scores. Your RP flies you around a globe through every Valorant map in release order, from Bind to the Protocol's hidden HQ.

- **Daily**: seven timed prompts, the same for everyone each day. Streaks unlock route colours and Team Deathmatch maps.
- **Infinity**: endless rounds, three lives, and a clock that keeps getting shorter.
- **Agent Grid**: a 3×3 board. Name an agent who fits each row and column.

## What's in here

| File | What it does |
|---|---|
| `public/index.html` | The whole game |
| `public/404.html`, `public/_headers` | Not-found page and security headers |
| `src/worker.js` | The leaderboard (Infinity top 10, daily percentile, nicknames) and the feedback box |
| `wrangler.jsonc` | Tells Cloudflare how to run all of this |
| `package.json`, `package-lock.json` | Pin the version of Cloudflare's deploy tool |

## Putting it online (Cloudflare, free plan)

**Part 1: the game**

1. Make an account at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Go to **Workers & Pages → Create application → GitHub** and pick this repo. It can stay private.
3. Set the project name to exactly `valorillion`. It has to match `name` in `wrangler.jsonc`, or the build fails.
4. Leave the build command empty and the deploy command as `npx wrangler deploy`. Select **Save and Deploy**.
5. Open the `workers.dev` address it gives you. Every push to `main` updates the site.

Everything in the game works at this point. Leaderboards show only the player's own best runs, and the daily percentile is an estimate.

**Part 2: the shared leaderboard**

1. In the dashboard, open **D1 SQL database → Create Database** and name it `valorillion-db`.
2. Copy its ID into the `d1_databases` lines in `wrangler.jsonc`, remove the slashes in front of those lines, and push. The ID isn't a password, so it's fine in this repo.
3. The tables are created the first time someone opens the site.

Why it isn't automatic: the access token Cloudflare makes for GitHub builds [doesn't include D1](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), so a build can't create the database for you.

## Trying it on your own computer

Needs [Node.js](https://nodejs.org) 22 or newer. Run `npm install`, then `npm run dev`, and open the address it prints.

## Running the leaderboard

- Players get a random nickname and can change it, or remove their scores and feedback, in Settings.
- Stored: a scrambled random ID, the nickname, scores, and any feedback notes. No accounts, emails or IP addresses.
- Scores are checked for being possible, but the game runs in the player's browser, so a determined cheater can still fake one.
- To remove someone, open the database's console in the dashboard and run these, with their name filled in:

```sql
DELETE FROM scores WHERE mode != 'daily' AND pid IN (SELECT pid FROM players WHERE name = 'their name');
DELETE FROM players WHERE name = 'their name';
```

## Reading feedback

The result screen has a feedback box. Notes are saved in the same database, and no page or API route shows them, so only people with access to the Cloudflare account can read them. The box stays hidden until the database is connected. Each player can send up to 10 notes a day.

To read the newest ones, open the database's console in the dashboard and run:

```sql
SELECT id, datetime(at / 1000, 'unixepoch') AS sent_utc, mode, day, note FROM feedback ORDER BY at DESC LIMIT 100;
```

To delete one, use its `id`:

```sql
DELETE FROM feedback WHERE id = 1;
```

## Disclaimer

Valorillion is an unofficial, fan-made trivia game. It is not affiliated with, endorsed by, sponsored by or approved by Riot Games, Inc. or anyone officially involved in making VALORANT. VALORANT, Riot Games and all related names, characters and maps are trademarks or registered trademarks of Riot Games, Inc.
