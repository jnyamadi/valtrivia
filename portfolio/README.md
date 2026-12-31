# Personal site: five versions

Five complete designs with the same content. Pick one, delete the rest.

| Folder | Idea | What moves |
|---|---|---|
| `public/marbling` | Marbled paper with wet ink | A WebGL fluid solver stirs the pattern and your name |
| `public/descent` | One long dive, from a boat to the seabed | Fish with real spines, schools that scatter, a swinging fishing line |
| `public/jelly` | Your name in five gelatin letters | Soft-body letters to throw, cards with springy edges, skills that pile up |
| `public/clothesline` | Laundry day | Cloth you can grab, in a wind that changes |
| `public/stretch` | Black, white and one blue | A variable font whose letters trade width; also prints as a resume |

No frameworks and no build step: each design is one HTML file and a picture or two. All of them work on phones, by keyboard and with reduced motion switched on.

## Fill in

Search a page for `laceholder` to find every blank: projects two and three, the second job, and education. The contact address is Valtrivia's public one, so swap it if you have another.

## Run it

```sh
cd portfolio
npm install
npm run db:local   # makes the local message table, once
npm run dev
```

## Put it online

1. `npx wrangler d1 create portfolio-db`, then paste the ID it prints into `wrangler.jsonc`.
2. `npx wrangler d1 execute portfolio-db --remote --file=schema.sql`
3. Move your chosen design's files up into `public/`, replacing the overview page.
4. `npm run deploy`

Read messages with `npx wrangler d1 execute portfolio-db --remote --command "SELECT datetime(created_at/1000,'unixepoch') AS at, name, email, message FROM messages ORDER BY id DESC"`.

The form has a hidden trap field for bots and a limit of 3 messages an hour per sender and 60 in total. It stores a daily-changing hash of the sender's IP address, not the address. If spam still gets in, add Cloudflare Turnstile.
