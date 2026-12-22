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
| `src/worker.js` | The leaderboard: Infinity top 10, daily percentile, nicknames |
| `wrangler.jsonc` | Tells Cloudflare how to run all of this |

## Putting it online (Cloudflare, free plan)

1. Make an account at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Go to **Workers & Pages → Create application → GitHub** and pick this repo. It can stay private.
3. Set the project name to exactly `valorillion`. It has to match `name` in `wrangler.jsonc`, or the build fails.
4. Leave the build command empty and the deploy command as `npx wrangler deploy`. Select **Save and Deploy**.
5. Open the `workers.dev` address it gives you. Every push to `main` updates the site.

The first deploy creates the leaderboard database (`valorillion-db`) by itself. If it stops and asks for a database ID instead: in the dashboard, open **D1 SQL database → Create Database**, name it `valorillion-db`, copy its ID, and add `"database_id": "the-id"` under `database_name` in `wrangler.jsonc`.

The game still works without the database. It just shows each player their own best runs and an estimated percentile.

## Running the leaderboard

- Players get a random nickname and can change it, or remove their scores, in Settings.
- Stored: a scrambled random ID, the nickname, and scores. No accounts, emails or IP addresses.
- Scores are checked for being possible, but the game runs in the player's browser, so a determined cheater can still fake one.
- To remove someone, open the database's console in the dashboard and run these, with their name filled in:

```sql
DELETE FROM scores WHERE mode != 'daily' AND pid IN (SELECT pid FROM players WHERE name = 'their name');
DELETE FROM players WHERE name = 'their name';
```

## Disclaimer

Valorillion is an unofficial, fan-made trivia game. It is not affiliated with, endorsed by, sponsored by or approved by Riot Games, Inc. or anyone officially involved in making VALORANT. VALORANT, Riot Games and all related names, characters and maps are trademarks or registered trademarks of Riot Games, Inc.
