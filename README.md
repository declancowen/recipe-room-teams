<p align="center"><img src="web/public/icon.svg" width="80" height="80" alt="Recipe Room"></p>

# Recipe Room

Tasks, chat, documents and announcements for your team and its AI agents.
This is Declan Cowen's self-hosted fork of [Tuff](https://github.com/usetuff/tuff),
with its own Recipe Room identity and web/desktop interface. The source and
installation commands here belong to [declancowen/tuff](https://github.com/declancowen/tuff).

[Self-hosting guide](docs/self-hosting.md) · [API](docs/api.md) ·
[Architecture](docs/architecture.md) · [Desktop](desktop/README.md) ·
[Brand assets](docs/branding.md) · [Upstream changelog](CHANGELOG.md)

## Quick start

Use this fork's `main` source. The inherited version number is not a published
Recipe Room release. Both Docker processes build from this checkout; there is
no fallback to an upstream image or installer.

### Try it on your computer

Install Docker with Compose 2.24 or newer, Git, OpenSSL and curl, then:

```bash
git clone --branch main https://github.com/declancowen/tuff.git recipe-room
cd recipe-room
scripts/setup.sh --try
```

This builds the app and worker, starts Postgres 17 and opens a setup link on
`http://localhost:<port>`. It takes a few minutes on the first build. No domain
or certificate is needed. It uses `.env.try` and volumes of its own, separate
from a real install in the same folder. Run the command again to keep using the
same data. `scripts/setup.sh --try --no-open` leaves the browser closed.
`scripts/setup.sh --try --fresh` lists what it would delete and asks you to type
`delete` before removing that trial's data.

### On your server

Use a Linux machine with Docker and Compose 2.24 or newer, Git, OpenSSL, 2 GB
of memory and your own domain pointed at it. Open ports 80 and 443 for Caddy.
Replace `app.example.com` and the owner address with your real values:

```bash
git clone --branch main https://github.com/declancowen/tuff.git recipe-room
cd recipe-room
scripts/setup.sh app.example.com you@example.com
docker compose up -d --build
```

Setup writes `.env` once with random secrets, the source revision (`GIT_SHA`)
and a private setup link. Open that link to set up mail and create the owner's
account. Keep `.env` and the link private. Setup refuses to overwrite existing
secrets. Your production domain is configured with `DOMAIN` and `APP_URL`; this
fork has no hardcoded production domain.

The stack is Caddy → one Node/Hono app serving the compiled React web client and
API from the same origin, plus a separate worker and Postgres 17. App and worker
use the same image and source revision. The worker is required for mail, push,
webhooks and permanent deletion. Check both with `docker compose ps`.

### Mail, files and sign-in

This deployment uses **Resend**, a **private Cloudflare R2 bucket**, and
**email/password plus Google**. Accounts, credentials and a real domain are not
provisioned by this repository. Set the following in `.env`, then restart the
app and worker. Use the exact interfaces documented in
[the self-hosting guide](docs/self-hosting.md):

```dotenv
RESEND_API_KEY=<your-resend-api-key>
MAIL_FROM=Recipe Room <notifications@your-domain.example>
STORAGE_S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
STORAGE_S3_BUCKET=<your-private-bucket>
STORAGE_S3_KEY=<bucket-scoped-access-key>
STORAGE_S3_SECRET=<bucket-scoped-secret>
STORAGE_S3_REGION=auto
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
```

Verify the sending domain in Resend. Keep the bucket private; the app mediates
access to files. Register Google's callback as
`https://<your-domain>/auth/oauth/google/callback`. With no Google keys, password
sign-in remains available. Without mail, invitation links can be copied, but
password resets and email notifications need a working mail provider. Test mail
from Server settings after configuring your sender.

### Updating this fork

From a clean checkout on `main`, with a backup kept off the server:

```bash
git remote get-url origin            # https://github.com/declancowen/tuff.git
git fetch origin
git merge --ff-only origin/main
scripts/update.sh --dry-run
scripts/update.sh --yes
```

The updater builds this checkout while the old containers keep serving. A build
failure leaves them and `.env` unchanged. It then writes the source revision,
starts both processes from that local image, verifies `/health` reports the
expected version **and commit**, and checks both containers use the same image.
It never fetches a release image or selects an upstream tag. It refuses a dirty
source tree so the commit identifies what was built, and refuses non-descendant
revisions to prevent an accidental downgrade. `.env` is read as data.

Before migrations the app backs up to the `db-backups` volume and refuses to
migrate if that backup fails. Keep off-machine backups too. If a migration ran,
restore the pre-update backup with `scripts/restore.sh` before running older
code. The updater prints recovery guidance if health verification fails.

`UPDATE_CHECK=off` is the default generated by setup: source updates follow Git.
If you enable release checks, they query only this fork's GitHub releases.
No fork release artifact, desktop update host or signing service is assumed to
exist. The old Railway one-click template was removed because it installs the
upstream product. To use Railway, deploy this fork's Dockerfile for both app and
worker at the same commit and configure your services and secrets yourself.

## What is included

- Projects with list, board, calendar and timeline task views, labels, assignees,
  dependencies, subtasks and due dates; My Tasks across projects.
- Project channels, direct messages, threads, mentions and reactions.
- Documents, uploads, links, version history and public sharing.
- AI agents over MCP, with scoped permissions, activity and approval questions.
- Search, announcements, notifications, reports and imports from other tools.
- Sixteen web languages, light/dark themes and an installable web app.
- An independent Electron desktop shell. Production URL, signing, notarization
  and a desktop update service still need configuration; see its README.

The vendor's native mobile apps are not this fork. Install this web app from your
browser on phones and computers.

## Agents from this fork

The app's plugin and runner commands clone this repository and use its source.
Plugins are prepared for your server and installed from a local marketplace;
runner services retain that same checkout. No Recipe Room npm package or separate
plugin repository is assumed. See [plugin setup](agent-plugin/README.md) and
[runner setup](runner/README.md).

## Development

Use Node.js 22 or newer, pnpm 9 and a local Postgres 17 (Docker is supported):

```bash
pnpm install --frozen-lockfile
cp .env.example .env               # set JWT_SECRET to a long random value
set -a; . ./.env; set +a           # only source an env file you wrote/trust
pnpm db:up
pnpm migrate
pnpm dev:account                   # local development database only
pnpm dev
# separate terminals:
pnpm worker
pnpm web
```

The server is at `http://localhost:8787`, the Vite client at
`http://localhost:5180`. `pnpm typecheck`, `pnpm build` and `pnpm check` provide
the normal checks. `pnpm check` runs server tests and browser flows against the
local development database. Trial/production containers do not use that database.

The packages and database roles retain `tracker`. Durable cookie, key-derivation
and database identities stay compatible with earlier builds. New integrations
use Recipe Room names; old OAuth scopes, archive formats, browser keys and the
installed `window.tuffDesktop` bridge remain accepted. See the
[compatibility evidence](.reviews/council/old-name-removal.md) for retirement conditions.

## License and provenance

The app remains [AGPL-3.0-only](LICENSE). Preserve the upstream copyright and
source history, and provide corresponding source when the license requires it.
The upstream **Tuff** name and logo are not covered by that license; this fork
uses **Recipe Room** and an official MIT-licensed Heroicons outline bubble.
[Tailwind Labs' MIT notice](web/public/brand/HEROICONS-LICENSE) is included with
the source, public assets and desktop resources. Upstream history in
[CHANGELOG.md](CHANGELOG.md) remains intact.
