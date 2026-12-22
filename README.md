# DealCatalyst

An internal deal tracker: a dashboard of deals with filters, tags, resources, comments, and AI-written
summaries and market reports.

![The web demo's dashboard, with five sample deals](docs/images/demo-dashboard.png)

It comes in two versions that share the same screens and API code:

| Version | Data | AI | Needs |
|---|---|---|---|
| **Real app** | Postgres | OpenAI | Node, and an OpenAI key for the AI buttons |
| **Web demo** | The visitor's browser | Saved sample responses | Nothing: it is a static site |

## Run the real app

You need Node 22.12 or later. Run these from the repo's folder.

1. Install the packages:

   ```sh
   npm install
   ```

2. Create your settings file. Git ignores `.env`, so your key stays out of the repo.

   ```sh
   cp .env.example .env
   ```

3. Start Postgres, and leave it running in its own terminal. The data is kept in `.local-db/` when you
   stop it with Ctrl-C.

   ```sh
   npm run db:local
   ```

4. In a second terminal, create the tables and add the sample data:

   ```sh
   npm run db:push
   npm run db:seed
   ```

5. Start the app, then open <http://localhost:5001>:

   ```sh
   npm run dev
   ```

### Settings

These go in `.env`. A setting that is already in your environment wins over the file.

| Setting | What it does | If you leave it out |
|---|---|---|
| `DATABASE_URL` | The Postgres to use | The app doesn't start |
| `OPENAI_API_KEY` | Turns on the AI buttons | They say what to set. Everything else works |
| `OPENAI_MODEL` | The OpenAI model. It must be a current reasoning model | `gpt-6-luna` |
| `PORT` | The port to listen on | `5000`, which macOS uses for AirPlay |
| `HOST` | The address to listen on | `0.0.0.0`, which lets other computers on your network in |

The app has no login, so anyone who can reach it can read and change every deal. `.env.example` sets
`HOST=127.0.0.1`, which lets in only your own computer.

### Use your own Postgres or Neon

Set `DATABASE_URL` in `.env` to its address and skip step 3. The seed stops without changing anything if
the database already has users.

### Upgrade an older database

Run `npm run db:push`. It adds a column for the text of market reports and keeps all your data. Reports
made before the upgrade have only a title, so generate them again to read them.

### Check the AI with your own key

The automated tests use a stand-in for OpenAI, so only you can check the real thing.

1. Put your key in `.env` and run `npm run dev`.
2. Open a deal and choose **AI Tools**.
3. Generate the summary and the market research. Both should be about that company, and each should take
   less than 60 seconds.
4. Reload the page and choose **View Report**. The report should still be there.

If a report runs out of time, raise `timeout` in `server/openai.ts`. The terminal shows one line for each
AI call, with its model and token counts.

### Run the production version

```sh
npm run build
npm start
```

## Run the web demo

It needs no `.env`, database or key:

```sh
npm run dev:demo
```

The demo runs the API code from `shared/routes.ts` in the browser. `client/src/demo/` holds its storage and
its saved AI responses. The **Reset demo** button brings back the sample deals.

### Hosting

`npm run build:demo` writes the site to `dist/demo`, built to be served at `/apps/dealcatalyst`. `vercel.json`
holds the settings for a Vercel project connected to this repo, which needs no environment variables. The
personal website passes `/apps/dealcatalyst` on to that project. The project's own address works too.

## Tests

| Command | What it checks |
|---|---|
| `npm run check` | Types |
| `npm test` | The API, on a temporary Postgres that it starts itself |
| `npm run build && npm run build:demo && npm run test:e2e` | Both built versions, in your installed Chrome |
| `npm run check:bundles` | The built files hold no secrets, and neither version holds the other's code |

Tests never use `DATABASE_URL`. To run them on a Postgres of your own, set `TEST_DATABASE_URL` to its
address. They create their own databases there and delete them afterwards.

## Where things are

| Folder | What it holds |
|---|---|
| `client/` | The React app. `client/src/demo/` is used only by the web demo |
| `server/` | The real server: Express, Postgres and OpenAI |
| `shared/` | The API routes, database schema and sample data, used by both versions |
| `scripts/` | The database commands and build checks |
| `tests/`, `e2e/` | API tests and browser tests |

## Security

In December 2026 this repo got a security sweep, which covered two things:

- **Dependencies:** `npm audit` was run on every package, development tools included. All the known
  vulnerabilities it listed were fixed, and it then reported 0.
- **Faults found while building the web demo:** the API no longer sends users' passwords in its replies, and
  Git now ignores `.env` files, so a key saved there isn't committed by accident.

It was not a full security review. New vulnerabilities are published all the time, so run `npm audit` for the
current list. The app still has no login: see [Settings](#settings).

## License

DealCatalyst is available under the [MIT License](LICENSE).
