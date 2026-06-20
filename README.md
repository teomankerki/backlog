# backlog

A minimal, self-hosted backlog/kanban board. Three columns (backlog / working / done), items with project + tags, single-tenant (one organization per deployment).

Stack: Node + Express + Postgres + React (Vite), TypeScript throughout.

## Setup

1. `cp .env.example .env` and set `SYSADMIN_PASSWORD` and `JWT_SECRET`.
2. (Optional) Set `DATABASE_URL` for Postgres. Schema loads automatically on startup.
3. `npm install`
4. `npm run dev` — server on :4000, client on :3000.

### Storage backends

- **No `DATABASE_URL`** → JSON file at `./data/backlog.json` (override with `DATA_FILE=...`). Great for local dev or tiny deployments.
- **`DATABASE_URL` set** → Postgres. Schema is created automatically.

The JSON backend is a single file — back it up or commit it as you like. Drop in `DATABASE_URL` later when you outgrow it (note: data does not migrate automatically).

## Roles

- **sysadmin** — log in with username `sysadmin` and the env password. Manages org name and users.
- **user** — created by sysadmin. Can CRUD projects, tags, and items.

## Production

`npm run build && npm run start`. The server serves the built client from `packages/client/dist`.

Tweak the schema and UI per project — that's the point.
