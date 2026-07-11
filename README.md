# VAC Safe Community — Bot Suite

A monorepo containing 5 independent Discord bots that all share one
PostgreSQL database via a common `@vac-safe/core` package.

## Bots

| Bot | Status | Folder |
|---|---|---|
| **VAC Safe Tickets** | ✅ Built | `apps/tickets-bot` |
| VAC Safe Giveaways | Not yet built | `apps/giveaways-bot` |
| VAC Safe Announcements | Not yet built | `apps/announcements-bot` |
| System (Mod/Anti-Raid/Anti-Nuke/Logging/Permissions/Custom Commands/Help) | Not yet built | `apps/system-bot` |
| VAC Safe Vouch | Not yet built | `apps/vouch-bot` |

## Structure

```
packages/core/       shared Discord client factory, Prisma client, theme, permissions
  prisma/schema.prisma   the ONE schema every bot reads/writes
apps/tickets-bot/    VAC Safe Tickets — fully implemented
```

## Setup

1. **Install dependencies** (run at repo root — this is an npm workspaces monorepo):
   ```
   npm install
   ```
   This also runs `prisma generate` automatically via `postinstall`.

2. **Database**: create a Postgres database (Railway's Postgres plugin works
   great here). Put the connection string in `DATABASE_URL`.

3. **Run migrations** (from repo root):
   ```
   npm run prisma:migrate
   ```

4. **Configure the Tickets bot**:
   ```
   cd apps/tickets-bot
   cp .env.example .env
   ```
   Fill in:
   - `DISCORD_TOKEN` / `DISCORD_CLIENT_ID` — from the Discord Developer Portal
   - `BOT_OWNER_IDS` — comma-separated Discord user IDs with full override access
   - `DATABASE_URL` — same one as above

5. **Register slash commands** (once, or whenever commands change):
   ```
   npm run deploy-commands --workspace=@vac-safe/tickets-bot
   ```
   Tip: set `DISCORD_DEV_GUILD_ID` in `.env` while developing so commands
   sync instantly to one test server instead of waiting up to an hour for
   global propagation.

6. **Run it**:
   ```
   npm run dev:tickets     # local dev, auto-reload
   npm run build && npm run start:tickets   # production
   ```

## Deploying to Railway

Each bot is its own Railway **service** pointing at this same repo:
- Root Directory: leave as repo root (needed for the npm workspace to resolve `@vac-safe/core`)
- Start Command: already set in `apps/tickets-bot/railway.json` → `npm run start --workspace=@vac-safe/tickets-bot`
- Add a Postgres plugin once and share its `DATABASE_URL` across all 5 bot services as an environment variable.
- Each service needs its own `DISCORD_TOKEN` / `DISCORD_CLIENT_ID`.
- Railway's health check hits `GET /health`, which `@vac-safe/core`'s client factory serves automatically.

## Permission levels

Priority (highest to lowest): `BOT_OWNER` (env var) → `SERVER_OWNER` (Discord
server owner) → `SUPER_ADMIN` → `ADMIN` → `CONFIG_CREATOR` → `STAFF` → `NONE`.
Admin-tier ticket commands (setup, category management, settings) require
`ADMIN`+. In-ticket actions (claim, close on behalf of someone else,
transcript for staff, add/remove user) require `STAFF`+. The ticket creator
can always close/view their own ticket's transcript.

Grant levels per server via direct DB writes for now (`Permission` table) —
a `/permissions` admin command for the System bot is a good next addition.

## What's implemented in VAC Safe Tickets

- `/ticket setup` — posts the panel embed + category dropdown in a channel
- `/ticket panel set` / `/ticket panel refresh` — customize & resync the panel
- `/ticket category add|edit|remove|list` — fully dynamic, DB-backed, dropdown updates live with no restart
- `/ticket staff role-set` — default staff role suggestion
- `/ticket message set-created` — customizable creation message with `{user} {staff_role} {category} {ticket_name}`
- `/ticket settings` — current config snapshot
- Ticket channel creation with correct permission overwrites (creator + staff role + admins only)
- Buttons: Claim, Close (generates + attaches an HTML transcript), Reopen, Transcript, Add User, Remove User
- All actions write to the shared `Log` table
- VAC Safe purple/blue (`#7C3AED` / `#00BFFF`) themed embeds throughout, with per-guild override support built into `@vac-safe/core`

## Next steps

Say which bot to build next: **Giveaways**, **Announcements**, **System**, or **Vouch**.
