# Hosting Valtrivia

The site runs on Cloudflare's free plan.

## Part 1: the game

1. Make an account at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Go to **Workers & Pages → Create application → GitHub** and pick this repo.
3. Set the project name to exactly `valtrivia`. It has to match `name` in `wrangler.jsonc`, or the build fails.
4. Leave the build command empty and the deploy command as `npx wrangler deploy`. Select **Save and Deploy**.
5. Open the `workers.dev` address it gives you. Every push to `main` updates the site.

## Part 2: the database for scores and feedback

The live site is already connected to its database. To set up a new copy:

1. In the dashboard, open **D1 SQL database → Create Database** and name it `valtrivia-db`.
2. Replace the ID in `d1_databases` in `wrangler.jsonc` with yours and push. The ID isn't a password, so it's fine in a public repo.
3. The tables are created the first time a score or a note is saved.

Without a database the game still works, but no scores or feedback are saved, and "better than X% of players" is an estimate. Feedback notes wait in each player's browser until the database is there.

Why it isn't automatic: the access token Cloudflare makes for GitHub builds [doesn't include D1](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), so a build can't create the database for you.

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

If a day's prompts were swapped, later sets are saved with a number after the date, such as `2026-12-23#2`.

- Names are random labels like "Lucky Falcon 42", so you can tell players apart. Players don't pick them.
- Stored: a scrambled random ID, that label, scores, and any feedback notes. No accounts, emails or IP addresses.
- Scores are checked for being possible, but the game runs in the player's browser, so a determined cheater can still fake one.

## Reading visits and games played

Each browser adds to a total at most once a day, so the numbers are close to people, not clicks. They hold no player IDs.

```sql
SELECT day,
  SUM(CASE WHEN what = 'visit_new' THEN c ELSE 0 END) AS new_visitors,
  SUM(CASE WHEN what = 'visit_back' THEN c ELSE 0 END) AS returning,
  SUM(CASE WHEN what = 'daily_start' THEN c ELSE 0 END) AS daily_started,
  SUM(CASE WHEN what = 'daily_done' THEN c ELSE 0 END) AS daily_finished,
  SUM(CASE WHEN what = 'inf_start' THEN c ELSE 0 END) AS infinity_started,
  SUM(CASE WHEN what = 'grid_start' THEN c ELSE 0 END) AS grid_started,
  SUM(CASE WHEN what = 'grid_done' THEN c ELSE 0 END) AS grid_finished,
  SUM(CASE WHEN what = 'share' THEN c ELSE 0 END) AS shared
FROM counts GROUP BY day ORDER BY day DESC LIMIT 60;
```

Days are the player's own date. `past_`, `practice_` and `inf_done` totals are in the table too. Countries, devices and which sites people came from are in Cloudflare's dashboard under **Web Analytics**, for visits to the custom domain.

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

## Deleting a player's data

The [privacy policy](../public/privacy.html) promises to delete a player's data within 30 days when they ask through the Feedback button. People can also email the contact address, but only a feedback note carries the ID you need. Look for new requests:

```sql
SELECT pid, datetime(at / 1000, 'unixepoch') AS sent_utc, note FROM feedback WHERE note LIKE '%delete%' ORDER BY at DESC;
```

Then use that note's `pid` in all three:

```sql
DELETE FROM scores WHERE pid = 'PUT-THE-PID-HERE';
DELETE FROM players WHERE pid = 'PUT-THE-PID-HERE';
DELETE FROM feedback WHERE pid = 'PUT-THE-PID-HERE';
```

Collecting anything new, or adding ads or accounts? Update `public/privacy.html` and its date first.
