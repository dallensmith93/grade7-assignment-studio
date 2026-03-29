# Grade 7 Assignment Studio

A small full-stack app for generating printable **grade 7 math assignments** with a **server-validated answer key**. The UI is tuned for a fast teacher workflow on desktop or tablet.

## Stack

- **Frontend:** React, TypeScript, Vite
- **API:** Node.js, Express, TypeScript
- **Database:** SQLite ([better-sqlite3](https://github.com/WiseLibs/better-sqlite3)) — one local file, no cloud account
- **Math:** [math.js](https://mathjs.org/) for fraction equality and validation helpers

## Quick start

1. **Install dependencies** (from this folder):

   ```bash
   npm install
   ```

2. **Configure the API** — optional `server/.env` (see `.env.example`):

   - `SQLITE_PATH` — full or relative path to the database file (default: `server/data/studio.db`, created automatically).

3. **Configure the client** — optional `client/.env.local`:

   ```env
   VITE_API_URL=http://localhost:8787
   ```

   For local development you can omit this and rely on the Vite dev proxy (`/api` → API).

4. **Run both apps:**

   ```bash
   npm run dev
   ```

   - UI: [http://localhost:5173](http://localhost:5173)
   - API: [http://localhost:8787](http://localhost:8787)  
   - Health: [http://localhost:8787/api/health](http://localhost:8787/api/health) (shows `dbPath`)

5. **Build for production:**

   ```bash
   npm run build
   npm run start -w server
   ```

   Back up `server/data/studio.db` (or your `SQLITE_PATH`) if you want to keep history, templates, and favorites. Serve `client/dist` as static files and set `VITE_API_URL` when building the client if the API is on another origin.

## API endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/assignments/generate` | Build a new assignment (saved to SQLite) |
| `GET` | `/api/assignments/recent` | Recent assignments for this teacher id |
| `GET` | `/api/assignments/templates` | Saved templates |
| `POST` | `/api/assignments/save-template` | Upsert a named template |
| `GET` | `/api/assignments/favorites` | Favorite setting presets |
| `POST` | `/api/assignments/favorite` | Upsert a favorite config |

Headers:

- `X-Teacher-Id` — optional; the browser stores a UUID in `localStorage` so history is per device.

## Security notes

- The database file lives **only on the machine running the API** (unless you point `SQLITE_PATH` at a shared drive).
- No database secrets are sent to the browser.

## Tests

```bash
npm test
```

Covers non-empty generation per topic, validation, and consistency between problems and answers.

## Project layout

```
grade7-assignment-studio/
  client/          # Vite + React UI
  server/          # Express API + generators + SQLite
  package.json     # npm workspaces
```

## PDF export

Use **Print / Save as PDF** in the browser; print styles hide the sidebar and toolbar and keep the sheet readable on letter-size paper.

## Native module note

`better-sqlite3` compiles a small native addon. If `npm install` fails on Windows, install the **Desktop development with C++** workload in Visual Studio Build Tools, then run `npm install` again.
