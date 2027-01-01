# Recipe Room production setup

Live app: `https://teams.reciperoom.io`, built from
`https://github.com/declancowen/recipe-room-teams` on one reviewed commit for both the app
and worker. The repository name and compatibility identifiers remain stable.

## Proposed web pipeline

[Installation and rollback instructions](web-deploy.md) cover only the existing
production Compose project. The release engineer prepares server access
and the owner approves the first waiting deployment. Until then follow
the private manual runbook. Its [proposed amendment](README-deployment.patch)
is for the operator to review and apply locally after activation.

On a qualifying main push the existing CI workflow tests the fork and builds
one app and worker image. GitHub verifies the complete served tree as the
runtime user against an independent build, signs provenance and publishes
to this repository's GHCR. The production environment gates a forced SSH
command carrying the commit and immutable digest. The approved job supplies
a short-lived, read-only GitHub token on SSH stdin. The server removes
its temporary registry login before replacing either process. The VPS verifies backups,
attestation, image, schema, HTTPS response bodies and worker heartbeat.
A failed switch restores the previous pair. Schema changes need human
review. The last manual restarts interrupted HTTP for roughly 11–17 seconds.
Budget the same until the app-first restart has been measured.

## Verified external setup — 29 December 2026

- Cloudflare MCP connects to the account holding the active `reciperoom.io` zone.
- Private R2 bucket `recipe-room-teams-uploads` exists, Standard storage,
  WEUR location. Its managed `r2.dev` endpoint is disabled and it has no
  public custom domains. The runtime uses a separate account credential
  restricted to object read/write in this bucket.
- Resend's sending-domain CNAME points to its verified provider target
  with proxying disabled. Cloudflare readback confirms the correction;
  Resend reports `teams.reciperoom.io` verified in `eu-west-1`. The sending
  key and sender are configured. The owner used the password-setup link on 29 December.
- `teams.reciperoom.io` now has a DNS-only A record pointing to the existing
  VPS, TTL 60. The prior Vercel CNAME was replaced on 29 December at
  19:47:54 UTC. Some resolvers may retain that old record for its former
  3600-second TTL. Fresh Cloudflare, Google and Quad9 lookups return the VPS.
- Public `/`, `/signin` and `/health` return HTTP 200 over trusted HTTPS.
  Health reports the image's short source commit, bucket storage and server edition;
  `/api/me` without a session returns 401. The Let's Encrypt certificate
  covers the app hostname and is renewed by the existing host Caddy.

## Running deployment and rebuilds

The private runbook identifies the app directory on the existing VPS. App, background worker and PostgreSQL 17 run in an isolated Compose
project. Only a loopback port is published for the app. PostgreSQL has no
public port. The existing host Caddy proxies the hostname to that loopback
port. Its four existing sites and T3 service were preserved and checked.

The deployment uses `docker-compose.prod.yml` plus a local
`docker-compose.vps.yml` override; the bundled standalone Caddy is disabled.
Automatic source updates intentionally refuse a custom Compose setup. The
private server runbook is `README-deployment.md`.
Both app and worker use the same source image. Do not pull an upstream image.

Use a VPS with persistent disk, Docker and Compose 2.24 or later. The existing
deployment runs PostgreSQL 17, app, worker and Caddy. Start with 4 GB RAM;
builds may need additional memory. Keep the database private. Configure host
backups and copy database backups off the server; R2 uploads do not back up
PostgreSQL.

For a fresh standalone server, clone this fork and run `scripts/setup.sh
teams.reciperoom.io <owner-email>`. It writes generated database/JWT/setup
secrets once and refuses to overwrite an existing `.env`. Follow
[self-hosting](self-hosting.md) for starting, updating and restoring the stack.
Keep the initial setup link private and create the owner before inviting users.
The live workspace is **Recipe Room**. Its owner is a server administrator. Its plan is
`unlimited`, with no seat, storage or agent ceilings imposed by the app.
The self-hosted edition has subscription billing disabled; no payment account
or subscription was created. Infrastructure provider usage remains separate.
Public signup is closed, so other people join through invitations.

Owner onboarding used the existing setup endpoint and password-ticket flow.
The temporary bootstrap password was generated in memory and discarded.
The owner chose the permanent password through the delivered email. The
operator's bootstrap session was signed out and both its access and refresh
tokens were confirmed rejected. The initial server setup link is now spent.

The running app has its mail and storage values configured privately. This
example is for recovery; Google credentials are optional and remain unset:

```dotenv
APP_URL=https://teams.reciperoom.io
MAIL_FROM="Recipe Room <notifications@teams.reciperoom.io>"
RESEND_API_KEY=<Resend sending key>
STORAGE_S3_ENDPOINT=<private bucket endpoint>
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

## Backups

Local pre-migration database backups remain on a private Docker volume.
A separate private R2 bucket, `recipe-room-teams-backups`, is provisioned for
encrypted database and environment-recovery snapshots. It has its own
bucket-only credential, separate from the application credential. No cloud
lifecycle expiration or deletion policy is enabled. Keep the private recovery
identity off the VPS in the operator's durable private recovery directory.
The private server runbook records the daily backup and isolated restore procedure.
Daily encrypted backups run at 03:17 UTC with up to ten minutes of jitter.
The completed recovery rehearsal downloaded a real off-host snapshot and
restored it into an isolated PostgreSQL 17 container with networking disabled.
Relations, functions, RLS policies, effective grants and all four role flags
matched. The owner/workspace snapshot was then backed up successfully.
Only encrypted local artifacts older than seven days are pruned; cloud objects
are retained. The VPS keeps only the public encryption recipient, with the
private decryption identity held off the server.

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
