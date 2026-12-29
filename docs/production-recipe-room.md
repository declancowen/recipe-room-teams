# Recipe Room production setup

Target: `https://teams.reciperoom.io`, built from
`https://github.com/declancowen/tuff` on one reviewed commit for both the app
and worker. The repository name and compatibility identifiers remain stable.

## Verified external setup — 29 December 2026

- Cloudflare MCP connects to the account holding the active `reciperoom.io` zone.
- Private R2 bucket `recipe-room-teams-uploads` exists, Standard storage,
  WEUR location. Its managed `r2.dev` endpoint is disabled and it has no
  public custom domains. Runtime S3 credentials have not been created.
- Resend's `mail.teams.reciperoom.io` CNAME points to `send.forge.rmta.net`
  with proxying disabled. Cloudflare readback confirms the correction;
  final Resend verification and delivery have not been tested.
- `teams.reciperoom.io` still has its existing Vercel CNAME. No app origin
  has been provisioned or deployed, and that record has not been changed.

## Host and secrets still needed

Use a VPS with persistent disk, Docker and Compose 2.24 or later. The existing
deployment runs PostgreSQL 17, app, worker and Caddy. Start with 4 GB RAM;
builds may need additional memory. Keep the database private. Configure host
backups and copy database backups off the server; R2 uploads do not back up
PostgreSQL.

On the selected server, clone this fork and run `scripts/setup.sh
teams.reciperoom.io <owner-email>`. It writes generated database/JWT/setup
secrets once and refuses to overwrite an existing `.env`. Follow
[self-hosting](self-hosting.md) for starting, updating and restoring the stack.
Keep the initial setup link private and create the owner before inviting users.

Add these values privately to the server's `.env` before starting app and worker:

```dotenv
APP_URL=https://teams.reciperoom.io
MAIL_FROM="Recipe Room <notifications@teams.reciperoom.io>"
RESEND_API_KEY=<Resend sending key>
STORAGE_S3_ENDPOINT=https://999bb6910a09e80e2164b6b0d8c762ea.r2.cloudflarestorage.com
STORAGE_S3_BUCKET=recipe-room-teams-uploads
STORAGE_S3_REGION=auto
STORAGE_S3_KEY=<bucket-scoped S3 access key ID>
STORAGE_S3_SECRET=<bucket-scoped S3 secret access key>
GOOGLE_CLIENT_ID=<Google web OAuth client ID>
GOOGLE_CLIENT_SECRET=<Google web OAuth client secret>
VAPID_SUBJECT=mailto:<operator-email>
```

These are placeholders, not active credentials. Use a separate R2 credential
restricted to object read/write in this bucket; the Cloudflare management MCP
token is not an S3 credential. Leave `SMTP_URL` empty when using Resend.
Never commit `.env`, provider keys or setup links.

## Authentication

The app owns its authentication and PostgreSQL stores accounts and sessions.
Email/password works without an external identity service. Google is optional;
Apple, GitHub and OIDC are supported options and are not required for launch.
Register Google's web callback as:

`https://teams.reciperoom.io/auth/oauth/google/callback`

Use that same HTTPS origin for the app, API, WebSocket and provider callbacks.
The desktop app's configured production origin is `teams.reciperoom.io` and its
native return scheme is `reciperoom-desktop`. Signing, notarization, installed
protocol association and live Google sign-in still require release verification.

## Before opening access

1. Point the app hostname to the selected origin and verify Caddy HTTPS. If
   enabling Cloudflare proxying, use Full (strict) TLS.
2. Verify Resend's domain status and send controlled signup/reset/invitation
   emails. Check links, sender identity and both email themes in real clients.
3. Verify owner setup, password sign-in, verification, reset, invitation,
   Google sign-in/linking, logout and session renewal on the deployed origin.
4. Upload and download a private attachment; verify unauthenticated access is
   denied and that worker/background jobs run from the same source revision.
5. Restore a database backup in an isolated environment and verify recovery.

Source tests and local Electron IPC checks do not replace these production
checks. The current Resend transport logs delivery failures; provider outage
retry/timeout behavior remains a separate reliability limitation.
