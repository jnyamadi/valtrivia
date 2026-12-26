# Valtrivia

A free daily Valorant trivia game in the browser. **[Play it here](https://valtrivia.net)**

![The Valtrivia home screen: today's game on the left and a dotted globe with Valorant maps on the right](docs/screenshot.jpg)

Each prompt asks you to name something from Valorant, such as an agent, a map, a skin line or a pro player. The rarer your answer, the more RP it scores, from Iron up to Radiant. Your RP flies you around a globe through every Valorant map in release order, from Bind to the Protocol's hidden HQ.

- **Daily**: seven timed prompts, the same for everyone each day. They're picked at random with a mix of easy, medium and hard, and no two alike. Now and then one is a Clutch Question: it has a single right answer, and every wrong guess lowers what it's worth. Streaks unlock route colours and Team Deathmatch maps.
- **Infinity**: endless rounds, three lives, and a clock that keeps getting shorter.
- **Agent Grid**: a 3×3 board. Name an agent who fits each row and column.

> **Spoilers:** the code holds every answer, and the daily prompts can be worked out from it.

## How it's built

The game is one HTML file with no frameworks. The globe is drawn on a canvas, and the music and sound effects are made in the browser. It runs on Cloudflare Workers, with a small D1 database for scores and feedback.

| File | What it does |
|---|---|
| `public/index.html` | The whole game, built into one file |
| `public/terms.html`, `public/privacy.html`, `public/legal.css` | Terms of service and privacy policy |
| `public/404.html`, `public/_headers` | Not-found page and security headers |
| `public/preview.jpg` | The picture shown when someone shares a link |
| `src/worker.js` | Saves scores, feedback and daily totals, and works out "better than X% of players" |
| `wrangler.jsonc` | Tells Cloudflare how to run all of this |
| `docs/hosting.md` | How to put it online and read the scores and feedback |

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev
```

Then open the address it prints. Scores and feedback go into a test database on your computer.

## What it saves

There are no accounts or cookies, and the database holds no emails or IP addresses. Your streak and results stay in your browser. The server gets your scores, any feedback you send, and a random ID with a random label like "Lucky Falcon 42". It also keeps daily totals of visits, games and shares, which aren't linked to a player, and the site uses Cloudflare Web Analytics. The [privacy policy](https://valtrivia.net/privacy) has the details, next to the [terms](https://valtrivia.net/terms).

## Found a wrong answer?

Use the **Feedback** button in the game, or open an issue here. Say which prompt it was and which answer should or shouldn't count.

## Using the code

You're welcome to read it. It has no open-source license, so please ask before you reuse it.

## Disclaimer

Valtrivia is an unofficial, fan-made trivia game. It is not affiliated with, endorsed by, sponsored by or approved by Riot Games, Inc. or anyone officially involved in making VALORANT. VALORANT, Riot Games and all related names, characters and maps are trademarks or registered trademarks of Riot Games, Inc.

Valtrivia was created under Riot Games' "[Legal Jibber Jabber](https://www.riotgames.com/en/legal)" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.
