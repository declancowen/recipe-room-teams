# Running Recipe Room on your own server

The README has the short version. This is everything else: each setting,
versions and updates, building from source, checking the image's
signature, running behind a proxy of your own, the owner from the command
line, push notifications, and signing in with other accounts.

## Try it on your computer

```bash
scripts/setup.sh --try
```

This is Recipe Room for one computer, to see what it is before you set up a
server. It needs Docker, `openssl` and `curl`, and:

1. finds a free port from 8080 up — one where nothing answers on
   `127.0.0.1` or `::1`;
2. makes the passwords and a setup token, in `.env.try`;
3. builds this checkout of the fork for both app and worker;
4. starts Postgres, the app and the worker from `docker-compose.try.yml`,
   with no Caddy and no TLS, the app published on `127.0.0.1` only;
5. waits until `/health` answers, prints the setup link
   (`http://localhost:<port>/setup?token=…`) and opens your browser on it.
   `--no-open` leaves the browser alone.

| | |
| --- | --- |
| Run it again | `scripts/setup.sh --try` starts the same install, with its data and its port. |
| Stop it | `docker compose -p recipe-room-try-<six> -f docker-compose.try.yml --env-file .env.try stop`, with the name the script prints (it prints the whole line). |
| Start fresh | `scripts/setup.sh --try --fresh` lists what it would delete — the database, the uploaded files and `.env.try` — and deletes them only when you type `delete`. It deletes only volumes labelled with this folder, and nothing when there is no `.env.try` naming them. |

**It keeps to itself.** It reads and writes `.env.try`, never `.env`, and
runs as a compose project of its own, `recipe-room-try-` and six characters of
the folder's path, with its own volumes and its own image
(`recipe-room:try-` and the same six). A real install in the same folder is never
touched. Name the project on every `docker compose` command for it
(`-p`), as the script does: a `COMPOSE_PROJECT_NAME` set in your shell
would otherwise win.

**It is not a server.** It runs over plain http with `TRY_LOCALHOST=1`,
which lets the browser keep its cookies on `http://localhost` (Safari
refuses secure cookies there). The app refuses to start with that setting
unless `APP_URL` is `http://localhost:<port>` or `http://127.0.0.1:<port>`,
and answers only requests addressed to `localhost` or `127.0.0.1` that no
proxy or tunnel says it forwarded. Mail can
be set up on the setup screen as on a server; signing in with Google, Apple
or GitHub needs a server's address and HTTPS. To run Recipe Room for a team, set
up a server as below.

## On Railway

The upstream one-click template does not deploy this fork. Use the supported
Docker route in the [README](../README.md), or configure Railway yourself with
`https://github.com/declancowen/tuff` as the source for both app and worker at
one commit. Build its Dockerfile for both, override the worker command with
`node --conditions=compiled server/dist/worker.js`, and provide Postgres 17,
private storage, the database role URLs, `APP_URL` and secrets. Configure platform
backups. No fork Railway template or account has been provisioned.

## What runs

`docker compose up -d` starts four containers from `docker-compose.prod.yml`:

| Service    | What it does |
| ---------- | ------------ |
| `postgres` | The database, on the `pgdata-prod` volume. Not published on any port. |
| `app`      | The API and the web app, on port 8787 inside the network. Migrates the database when it starts, after backing it up to the `db-backups` volume ([Backups](#backups)). Runs the source image `recipe-room:$GIT_SHA`, built from this checkout. |
| `worker`   | The same image, running the background work: mail, digests, webhooks, push, and the clear-out that really deletes what was deleted. |
| `caddy`    | HTTPS, and the only thing reachable from outside. |

Files people attach go to the `uploads` volume unless you set up a bucket.

### Four database roles

The database has four roles, and each process uses the narrowest one:

- `tracker` owns the tables and runs the migrations. It skips row-level
  security, so it never answers a request. The app uses it to migrate and
  for its start-up step, and the owner command and `reseal` use it.
- `tracker_app` answers every request, and holds the connection that
  listens for live updates (`LISTEN`). Row-level security applies to it:
  one workspace cannot read another's rows, even through a bug in a query.
- `tracker_worker` alone may call the worker's own functions.
- `tracker_auth` alone may write a password, a second factor, an address or
  a sign-in provider, make or end a session or a token, or delete an
  account. The app uses it only for signing in, so a fault anywhere else in
  the app cannot take over an account.

The database functions that run as the owner can be run only by the role
each is granted to. The purges, which delete whole workspaces, are the
owner's alone.

The migrations create `tracker_app`, `tracker_worker` and `tracker_auth`
with no password. Each time the app starts it gives the first two the
passwords from `APP_DB_PASSWORD` and `WORKER_DB_PASSWORD`, and
`tracker_auth` one derived from `APP_DB_PASSWORD`, so there is nothing to
set for it. To change one, change it in `.env` and run
`docker compose up -d`.

The app sends Postgres each password as a SCRAM verifier, never as the
password itself, so a log of the statement holds nothing that signs in.
Making `tracker_auth` a member of `tracker_app` needs the role that runs
the migrations (`DATABASE_URL`) to be a superuser, as the compose file's
`tracker` is — or, on Postgres 16 and later with a managed database whose
owner is not a superuser, to hold ADMIN OPTION on `tracker_app`
(`grant tracker_app to <owner> with admin option`, run once as a
superuser). Without it the migration stops and says so.

The app and the worker check this when they start. If the role they query
as is a superuser, has `BYPASSRLS`, or owns the tables, they refuse to
start and the log says why: something has overridden `DATABASE_URL_APP`,
and with it every workspace could read every other. Fix the URL and run
`docker compose up -d`.

## Settings

All settings live in `.env`, next to `docker-compose.prod.yml`. Every line
in it reaches the app and the worker. After a change, run
`docker compose up -d`.

### Required

`scripts/setup.sh` writes all of these.

| Variable | Meaning |
| -------- | ------- |
| `COMPOSE_FILE` | `docker-compose.prod.yml`, so that a plain `docker compose` uses it. Add `:docker-compose.build.yml` to build from source (below). |
| `RECIPE_ROOM_VERSION` | Informational source version. It never selects an upstream image. |
| `GIT_SHA` | Full source commit; setup/update write it. For manual builds, pass `GIT_SHA=$(git rev-parse HEAD)`. |
| `DOMAIN` | The name Caddy serves and gets a certificate for, like `app.example.com`. `localhost` gets a certificate of Caddy's own; to try Recipe Room on your computer, [`setup.sh --try`](#try-it-on-your-computer) is simpler. |
| `APP_URL` | **Required.** The address people open, like `https://app.example.com`; the server refuses to start without it. Links in emails — a password reset among them — are made from it and never from the request's `Host`, which whoever sends the request writes. Links in emails and the sign-in providers' redirects use it, and so do what has no request to read an address from: Slack's messages (Slack stays off without it) and the link previewer, which tells the sites it reads `RecipeRoomBot/1.0 (+APP_URL)`. Include the port if it is not 443. |
| `POSTGRES_PASSWORD` | Password of `tracker`, the database owner. |
| `APP_DB_PASSWORD` | Password of `tracker_app`. |
| `WORKER_DB_PASSWORD` | Password of `tracker_worker`. |
| `JWT_SECRET` | Signs sessions. Changing it signs everybody out. |
| `ENCRYPTION_KEY` | Encrypts what the server keeps to read back: second-factor secrets, GitHub and Slack tokens, an import's API key, the mail password or key saved in Server settings, the browser push key the server made for itself. At least 32 characters (`openssl rand -hex 32`). `setup.sh` writes it for a new server; without it they are encrypted with a key derived from `JWT_SECRET`, as before. See [Rotating the secrets](#rotating-the-secrets). |
| `SETUP_TOKEN` | The setup link's one-time token: `APP_URL/setup?token=…` opens the screen that sets up email and creates the owner's account. `setup.sh` writes it and prints the link; the app prints it in its log on every start until the server has an owner. It stops working the moment there is one. At least 32 letters and digits; anything shorter refuses to start. See [The first opening](#the-first-opening). |
| `OWNER_EMAIL` | Your email, as the server's owner. Until somebody owns the server, only this address can become the owner, on the setup screen or by signing up and confirming it. Left empty, any address can, through the setup link. **Left empty with no `SETUP_TOKEN` either, the first person to sign up and confirm an address owns the server.** It means nothing once the server has an owner. |

The three passwords must be letters and digits only, because they are put
into connection URLs as they are. `openssl rand -hex 24` makes a good one.
`POSTGRES_PASSWORD` is fixed once the database exists: Postgres reads it
only the first time, when the volume is empty.

### Ports

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `HTTP_PORT` | `80` | Host port for plain HTTP, which Caddy redirects to HTTPS and uses to get its certificate. |
| `HTTPS_PORT` | `443` | Host port for HTTPS. |

Let's Encrypt needs ports 80 and 443 on the public address. Use other ports
only with `localhost`, or behind a proxy of your own (below).

Behind Traefik instead of Caddy ([Behind Traefik](#behind-traefik)), the
ports are Traefik's, and these four name its side:

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `TRAEFIK_NETWORK` | `traefik` | The external Docker network Traefik is on. The app joins it. |
| `TRAEFIK_ENTRYPOINT` | `websecure` | Traefik's HTTPS entrypoint. |
| `TRAEFIK_CERTRESOLVER` | `letsencrypt` | The certificate resolver that gets the certificate for `DOMAIN`. |
| `TRAEFIK_ROUTER` | `recipe-room` | The name of Recipe Room's router, middlewares and service in Traefik. Another one for a second Recipe Room on the same Traefik. |

### Mail

Mail is set up on the setup screen or in **Server settings → Email**:
SMTP (server, port — 465, 587, 25 or 2525 — TLS, STARTTLS or none, user
and password) or a Resend API key, and the address mail comes from. The
password or key is stored encrypted with `ENCRYPTION_KEY` and never shown
again: the screen says only that one is saved, and keeps it while the
server and user stay the same. The app and the worker both send with what
is saved, the worker within thirty seconds of a change.

A mail server saved there must be at a **public address**. Recipe Room looks the
name up when it is saved and again for every email, refuses it if any of
its addresses is private, loopback, link-local, carrier-grade NAT
(100.64.0.0/10) or an IPv6 unique local address, and connects to the
address it checked. A relay of your own on a private network — a
`postfix` container on the compose network, a mail server on your LAN —
needs `SMTP_ALLOW_PRIVATE=1` in `.env`; plain SMTP ("none") is then allowed
to it, with no user. Link-local and cloud metadata addresses are refused
even then. `SMTP_URL` in `.env` is not checked this way: it is the
machine's own setting.

The variables below do the same from `.env`. **Set there, they win**:
Server settings shows them as set by the server's environment and cannot
change them.

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `SMTP_URL` | none | Your SMTP server: `smtps://user:password@host:465` for TLS, or `smtp://user:password@host:587` for STARTTLS, which is then required. Percent-encode `@`, `:` and `/` in the user and password. Nothing after the port. |
| `MAIL_FROM` | none | Who emails are from: `recipe-room@example.com` or `Recipe Room <recipe-room@example.com>`. Required whenever mail is set up, with `SMTP_URL` or `RESEND_API_KEY`: without it the app and the worker refuse to start. There is no default sender. |
| `RESEND_API_KEY` | none | Send through [Resend](https://resend.com) instead. Used only when `SMTP_URL` is not set. |
| `SMTP_ALLOW_PRIVATE` | off | `1` lets a mail server saved in Server settings be at a private address — a relay of your own, like a `postfix` container. Never link-local or a cloud's metadata address. |
| `CODE_HOSTS_ALLOW_PRIVATE` | off | `1` lets a project connect to a GitLab or Gitea of your own at a private address, over https or plain http. Never link-local or a cloud's metadata address, and never plain http to a public one. |

A password is never sent in the clear: `smtp://` with a password must
upgrade with STARTTLS, or the email is not sent. A relay on the same
network with no password, like a `postfix` container, may be plain.

#### Resend, from nothing to a test email

1. In Resend, **Domains → Add domain**: a subdomain kept for this, like
   `mail.example.com`, in the region nearest your people. Emails can then
   come from any address at that name, and from no other.
2. Add the DNS records Resend shows (DKIM, SPF and the return path) exactly
   as they are. On Cloudflare a CNAME among them must be "DNS only". It is
   usually verified within fifteen minutes, and can take up to 72 hours.
3. Add a DMARC record if the domain has none: a `TXT` at
   `_dmarc.example.com` with `v=DMARC1; p=none; rua=mailto:you@example.com`.
   Make it stricter once its reports show your own mail passing.
4. Leave **open and click tracking off**, as they are to begin with. Click
   tracking sends every link through another address first, and here those
   links are password resets, sign-ups and invitations.
5. **API keys → Create**: sending access only, for that one domain.
6. In `.env`, or in the variables of **both** the app and the worker where
   each has its own. The worker sends the daily email.

   ```bash
   RESEND_API_KEY=re_...
   MAIL_FROM=Recipe Room <hello@mail.example.com>
   APP_URL=https://app.example.com
   # and no SMTP_URL: with both, SMTP is used
   ```

   `APP_URL` is where every link in an email goes, and where the small mark
   at its top is read from (`/icon-512.png`), so it is the public `https`
   address.
7. Restart both, then **Server settings → Email → Send a test email**.

An email Resend refuses is not tried again: the log says `[mail] Resend
refused:` with the reason. `403` is a sender whose domain is not verified,
`401` a wrong key, and `429` too many at once (ten a second unless you ask
for more) or a plan's daily or monthly quota.

With no mail, emails are not sent and their links are not logged, and the
screens say so rather than "check your email": sign-up and "Forgot your
password?" say this server can't send email and to ask its owner. The
owner is made on the setup screen (below), with no email. Inviting still
works: an
invitation to an email address shows its link to whoever invited them, to
send on themselves. The link works once, only with that address, and
expires in a week; following it confirms the address. A forgotten password
cannot be reset without mail. Server settings has a button that sends a
test email.

Where an email or a screen would send somebody for help — to bring back a
deleted workspace, or about an email or password change they did not
make — it tells them to ask the owner of this server, not teams.reciperoom.io.

### Files

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `STORAGE_S3_ENDPOINT` | none | An S3-compatible endpoint, like `https://s3.eu-west-1.amazonaws.com` or a MinIO or R2 address. |
| `STORAGE_S3_BUCKET` | none | The bucket. |
| `STORAGE_S3_KEY` | none | Access key. |
| `STORAGE_S3_SECRET` | none | Secret key. |
| `STORAGE_S3_REGION` | `auto` | The bucket's region. |

Set all four of the first ones or none. Without them files go to the
`uploads` volume. Moving from the volume to a bucket does not copy the files
that are already there.

### Push notifications

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `VAPID_PUBLIC_KEY` | made by the server | The public half of the server's push key. |
| `VAPID_PRIVATE_KEY` | made by the server | The private half. |
| `VAPID_SUBJECT` | the server's address | How a push service can reach you: `mailto:you@example.com` or `https://…`. |

**Browser push works without setting anything.** With neither key in
`.env`, the server makes its own pair on its first start and keeps it in
the database, the private half encrypted like the other secrets there (under
`ENCRYPTION_KEY` when it is set; `reseal` moves it with the rest). The app
and the worker use the same pair, and it is never made again. Without
`VAPID_SUBJECT` the push services are given the server's own address, the
origin of `APP_URL` (`https://app.example.com`), and nobody's email. Only
when `APP_URL` is not `https:` — trying it on localhost — is it `mailto:`
the address mail is sent from (`MAIL_FROM` when `.env` sends mail, else
the sender saved in Server settings), never a person's own; with neither,
push is off and the app's log says to set `VAPID_SUBJECT`.

**The app and the worker must sign with the same pair.** Put `VAPID_*` on
both or on neither, and give both the same `ENCRYPTION_KEY` and
`JWT_SECRET`: with the compose file they share `.env`, but on a host where
each service has its own variables (Railway) one side can be missed. Each
logs the key it signs with by a short name (`signs browser push with key
1a2b3c4d`), and the worker says loudly when its key is not the app's.

Keys in `.env` win over the kept pair. Set them only if you want the pair
outside the database, for instance to move it between servers. Make it once:

```bash
docker compose exec app node -e "const c=require('crypto');const k=c.generateKeyPairSync('ec',{namedCurve:'prime256v1'});const p=k.publicKey.export({format:'jwk'});console.log('VAPID_PUBLIC_KEY='+Buffer.concat([Buffer.from([4]),Buffer.from(p.x,'base64url'),Buffer.from(p.y,'base64url')]).toString('base64url'));console.log('VAPID_PRIVATE_KEY='+k.privateKey.export({format:'jwk'}).d)"
```

Add both lines to `.env`, then `docker compose up -d`. **Keep the pair,
wherever it is.** A new one ends every subscription anybody has made, and
people have to turn notifications on again — which is also what happens
when keys are added to `.env` on a server that made its own, or taken out
of `.env` on one that had them. If the log says the kept key will not open,
it names the key that sealed it and the fix; the server never replaces it
on its own (see [Rotating the secrets](#rotating-the-secrets)).

Push reaches browsers and the installed web app. The upstream iPhone and Android
apps talk only to usetuff.com, so they get nothing from your server, and
your server does not claim its links for them: `/.well-known/apple-app-site-association`
is served only when `APPLE_APP_ID` names an app of your own
(`TEAMID.com.example.app`), and `/.well-known/assetlinks.json` names an
Android app only when `ANDROID_PACKAGE` and `ANDROID_CERT_SHA256` both say
which.

### Signing in with Google, Apple or GitHub

Each one is off until both of its values are set. Then its button appears
on the sign-in screen.

| Variable | Meaning |
| -------- | ------- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | An OAuth client of type "Web application" in Google Cloud. Redirect URI: `APP_URL/auth/oauth/google/callback`. |
| `APPLE_CLIENT_ID` | A Services ID in Apple Developer, with Sign in with Apple on. Return URL: `APP_URL/auth/oauth/apple/callback`. |
| `APPLE_TEAM_ID`, `APPLE_KEY_ID` | Your team, and the id of a Sign in with Apple key. |
| `APPLE_PRIVATE_KEY` | That key's `.p8` file, with `\n` for its line breaks. |
| `GITHUB_SIGNIN_CLIENT_ID`, `GITHUB_SIGNIN_CLIENT_SECRET` | A GitHub OAuth App. Callback URL: `APP_URL/auth/oauth/github/callback`. |

On your own server a provider never makes the first account: until
somebody owns the server, a new account through Google, Apple, GitHub or
your own provider is refused, and the owner signs up with email (see "The
owner from the command line"). After that, somebody new can sign in with a
provider only when they have an invitation, or when an owner has turned
sign-up on.

### Signing in with your own provider

Recipe Room can sign people in through the identity provider your company runs —
Keycloak, Pocket-ID, Authentik, Zitadel, Okta, Entra ID or any other that
speaks OpenID Connect. One provider for the whole server. It is on when the
first three values are set.

| Variable | Meaning |
| -------- | ------- |
| `OIDC_ISSUER` | The provider's issuer, like `https://auth.example.com/realms/acme`. |
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | A confidential client made in the provider. Redirect URI: `APP_URL/auth/oauth/oidc/callback`. |
| `OIDC_NAME` | What the button says: `Keycloak` makes it *Continue with Keycloak*. Plain text on one line, at most 40 characters. Without it, *Continue with SSO*. |

Recipe Room reads `OIDC_ISSUER/.well-known/openid-configuration` and keeps it for
an hour. The `issuer` in it must be `OIDC_ISSUER` exactly (a trailing slash
aside), and the issuer and every address in it must be https. Plain http
works only when `APP_URL` is `http://localhost`, for trying Recipe Room next to a
local provider. The client has to allow the scopes `openid email profile`
and PKCE.

If the provider can't be reached when somebody presses the button, the
button says so; the server still starts and every other way in works.

Somebody who signed in through the provider before is recognised by the
provider's id for them. Otherwise, an account here with the same email is
theirs only when the provider says the email is verified
(`email_verified`). Without that, the provider can make a new account but
never sign in to an existing one, and the new account's email only half
counts: it works, but the account can't become the server's owner or give
or be given a workspace, and if the email's real owner
later proves it (by Google, a password reset, or your provider marking it
verified), the account becomes theirs. Have your provider verify emails if
you can. When the provider signs somebody in to an existing account by its
email, that email is told, as when a way in is added from Account.

Your provider must never say `email_verified: true` for an email its users
can type in themselves: anyone could then put in somebody else's email and
sign in to their account here. In Keycloak, either don't let users edit
their email, or turn on "Verify email" so a changed email is unverified
until its owner confirms it.

A provider account with no email can't sign in. Changing your
email in Recipe Room unlinks the provider. Signing out of Recipe Room doesn't sign out of
the provider, and Recipe Room doesn't read groups or roles from it.

### GitHub and Slack in projects

A project can link a GitHub repository or post to Slack, through apps you
make yourself. Without them, Settings says they are not set up here.

| Variable | Meaning |
| -------- | ------- |
| `GITHUB_APP_ID`, `GITHUB_APP_SLUG` | A GitHub App of your own, and the slug in its address. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | The App's client id and secret. Callback URL: `APP_URL/auth/github/callback`. Setup URL: `APP_URL/auth/github/installed`. |
| `GITHUB_PRIVATE_KEY` | The App's private key, with `\n` for its line breaks. |
| `GITHUB_WEBHOOK_SECRET` | The App's webhook secret. Webhook URL: `APP_URL/hooks/github`. |
| `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET` | A Slack app of your own. Redirect URL: `APP_URL/auth/slack/callback`. |
| `SLACK_SIGNING_SECRET` | Its signing secret. Event requests URL: `APP_URL/hooks/slack`. |

### Everything else

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `PURGE_AFTER_DAYS` | `30` | How long a deleted thing can be restored before the worker removes it for good. At least 1; empty or not a number is the default. |
| `PG_POOL_MAX` | `20` | Database connections each process keeps. |
| `KLIPY_API_KEY` | none | A [KLIPY](https://klipy.com) key, for the GIF button in chat. The browser then asks KLIPY itself: see [What leaves your server](#what-leaves-your-server). |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | none | Cloudflare Turnstile keys. A project's public feedback page refuses every message without them. |
| `ORIGIN_SECRET` | none | Only if Cloudflare is in front: see the proxy notes below. |
| `PROXY_HOPS` | `2` | How many entries at the end of `X-Forwarded-For` your own proxies write. `1` behind a single proxy that appends (nginx with `$proxy_add_x_forwarded_for`, an AWS load balancer). See [Behind a proxy of your own](#behind-a-proxy-of-your-own). |
| `RECIPE_ROOM_IMAGE` | Unused by this fork | The supported compose route builds this checkout; it never infers a registry image. |
| `TRY_LOCALHOST` | off | Only for [trying Recipe Room on your computer](#try-it-on-your-computer), which sets it. Never on a server: with any `APP_URL` but `http://localhost` or `http://127.0.0.1` the app refuses to start. |
| `UPDATE_CHECK` | on | `off` stops the daily request for the latest release — see [Hearing of a new version](#hearing-of-a-new-version). |
| `BACKUP_RETENTION_DAYS` | `30` | How long the backups taken before migrating are kept. At least 1; empty or not a number is the default. See [Backups](#backups). |
| `SKIP_PRE_MIGRATION_BACKUP` | off | `1` migrates without backing up first. Only if you have backups of your own. |

The compose file sets `DATABASE_URL`, `DATABASE_URL_APP`,
`DATABASE_URL_WORKER`, `NODE_ENV`, `STORAGE_DIR`, `WEB_DIR`,
`MIGRATE_ON_START`, `BACKUP_DIR` and `PORT` itself, and a line in `.env`
with one of those names is ignored.

## What leaves your server

Your server sends us nothing. Nothing is counted, and the page has no
analytics script.

With nothing set up, the server makes one request of its own: once a day it
asks `api.github.com` whether a new release is out. `UPDATE_CHECK=off` stops
it ([Hearing of a new version](#hearing-of-a-new-version)).

Everything else goes out only once you set it up:

| Where | When | What goes there |
| ----- | ---- | --------------- |
| `api.resend.com` | `RESEND_API_KEY` is set | The emails Recipe Room sends. With `SMTP_URL`, they go to your SMTP server instead. |
| `accounts.google.com`, `oauth2.googleapis.com`, `www.googleapis.com` | Google sign-in is set up | Signing in, and fetching Google's keys to check it. |
| `appleid.apple.com` | Apple sign-in is set up | Signing in, and fetching Apple's keys to check it. |
| `github.com`, `api.github.com` | GitHub sign-in or the GitHub App is set up | Signing in, and a linked repository's issues and pull requests. |
| `slack.com` | The Slack app is set up | What a project posts to Slack. |
| `api.push.apple.com`, `api.sandbox.push.apple.com` | `APNS_KEY` is set | Pushes to iPhones. |
| `fcm.googleapis.com`, `oauth2.googleapis.com` | `FCM_SERVICE_ACCOUNT` is set | Pushes to Android phones. |
| `challenges.cloudflare.com` | The Turnstile keys are set | A project's public feedback page loads Turnstile there, and the server checks each message with it. |
| `api.klipy.com` | `KLIPY_API_KEY` is set | Sent by the browser, not the server, when somebody uses the GIF button: what they type, a random id kept in that browser (not the account), and which GIF they sent. The GIFs load from `static.klipy.com`. |
| `api.linear.app`, `uploads.linear.app`, `app.asana.com`, `api.plane.so`, `api.clickup.com`, `api.github.com`, your Jira site | Somebody imports from there | Requests made with the token that person pastes, during the import only. |
| `planefs-uploads.s3.amazonaws.com` | Somebody imports from Plane Cloud with *Bring attachments* on | Plane's files, at the signed addresses Plane's API answers, with no key. |
| `t<workspace>.p.clickup-attachments.com` | Somebody imports from ClickUp with *Bring attachments* on | ClickUp's files, at the addresses ClickUp's API answers for that ClickUp workspace, with no token. |

And to addresses that people on your server give it:

- links posted in chat, read for a preview, as `RecipeRoomBot/1.0 (+APP_URL)`;
- the GitLab or Gitea a project is linked to — gitlab.com or your own —
  with the token pasted there, to read the repository and add or remove
  its webhook (`CODE_HOSTS_ALLOW_PRIVATE=1` lets it be on your network);
- a project's webhooks, and a Claude Code routine's URL on
  `api.anthropic.com` when an agent is one;
- the push service a browser names when somebody turns on notifications;
- your bucket (`STORAGE_S3_ENDPOINT`) and your SMTP server;
- your own sign-in provider (`OIDC_ISSUER`): its discovery document, its
  keys and its token endpoint, and the browser goes to its sign-in page.

The page's security policy holds the browser to the same list. It connects
to your server, and to KLIPY when GIFs are on. Pictures load from any https
address, because people post links to them.

`server/test/what-leaves.test.ts` keeps this list true. It fails when an
outside address appears in the code and is not named here.

## Behind Traefik

If the machine already runs Traefik on ports 80 and 443 and it gets the
certificates for your other services, Recipe Room can stand behind it instead of
Caddy. Caddy stays the default; `docker-compose.traefik.yml` is added on
top of `docker-compose.prod.yml`, leaves Caddy out, and labels the app
for Traefik's Docker provider.

When setting up:

```sh
PROXY=traefik scripts/setup.sh app.example.com you@example.com
docker compose up -d
```

`setup.sh` adds the file to `COMPOSE_FILE`, writes `APP_URL` as
`https://<domain>` and writes the four `TRAEFIK_*` names ([Ports](#ports)).
Set them when you run it if your Traefik's differ —
`PROXY=traefik TRAEFIK_NETWORK=proxy TRAEFIK_CERTRESOLVER=le scripts/setup.sh …` —
or change them in `.env` later and run `docker compose up -d` again. On a
server set up already, add `:docker-compose.traefik.yml` to `COMPOSE_FILE`
in `.env`, put the `TRAEFIK_*` lines there, set `APP_URL` to
`https://<domain>`, and run `docker compose up -d --remove-orphans`, which
stops the Caddy that was running.

What Traefik needs on its side:

- **The Docker provider**, watching this machine's containers. With
  `exposedByDefault=false` that is fine: the app says `traefik.enable=true`.
- **The network.** Traefik and the app meet on an external Docker network
  (`TRAEFIK_NETWORK`). If Traefik is not on one yet:

  ```sh
  docker network create traefik
  ```

  and attach Traefik's container to it. The database and the worker stay
  on Recipe Room's own network, unreachable from Traefik.
- **An HTTPS entrypoint** (`TRAEFIK_ENTRYPOINT`) on 443, and a redirect
  from plain HTTP on your HTTP entrypoint, if Traefik does not already
  redirect everything.
- **A certificate resolver** (`TRAEFIK_CERTRESOLVER`) that can get a
  certificate for `DOMAIN` — Let's Encrypt's HTTP or TLS challenge on the
  same entrypoints, or DNS.
- **Its forwarded headers left as they are**: no `forwardedHeaders.insecure`,
  and nothing the internet can reach in `forwardedHeaders.trustedIPs`. Then
  Traefik writes the address that connected to it as `X-Forwarded-For`,
  and Recipe Room's limits count people rather than whatever a client wrote
  (below). With Cloudflare in front of Traefik and its ranges in
  `trustedIPs`, keep `PROXY_HOPS` at its default.

The labels carry what the Caddyfile does: the router on
``Host(`DOMAIN`)`` over TLS, websockets (Traefik passes the upgrade
through, nothing to set), a year of HTTPS only, no framing, no sniffing,
no `Server` header, and uploads up to 100 MB — a larger body is refused
before it reaches the app. Referrer-Policy is left to the app, which sets
it on every page and more strictly where an address carries a signature.

`scripts/update.sh` works the same behind Traefik.

## Behind a proxy of your own

If the machine already runs nginx or another proxy, you can drop
Caddy:

1. Delete the `caddy` service from `docker-compose.prod.yml` (or copy the
   file and point `COMPOSE_FILE` at the copy).
2. Publish the app to the machine only, under `app:`

   ```yaml
   ports: ['127.0.0.1:8787:8787']
   ```

3. Proxy your domain to `http://127.0.0.1:8787`, with websockets
   (`Upgrade` and `Connection` headers) and a body limit of at least 100 MB
   for uploads.

Never publish port 8787 to the internet without a proxy.

**How Recipe Room finds a person's IP.** Sign-in attempts, sign-ups and the API
are limited per IP. Recipe Room reads the IP from `X-Forwarded-For`: the entry
`PROXY_HOPS` places from the end — **the second-to-last** by default — or
the only entry when there are fewer. The default is right when the one
proxy in front of Recipe Room **replaces** the header with the address that
connected to it, and on Railway, whose proxy writes two entries. It is
wrong when a proxy **appends** to whatever the request already carried:
then a client that sends its own `X-Forwarded-For: anything` chooses the
address Recipe Room sees, and gets a fresh allowance on every request. Either make
the proxy replace the header, or set `PROXY_HOPS` to the number of entries
your proxies add.

- **Caddy**, as shipped, replaces the header. Nothing to do.
- **nginx**: use

  ```nginx
  proxy_set_header X-Forwarded-For $remote_addr;
  ```

  or keep `$proxy_add_x_forwarded_for`, which appends, and set
  `PROXY_HOPS=1`.
- **Traefik** replaces the header by default, for requests from addresses
  it does not trust ([Behind Traefik](#behind-traefik)). Do not set `forwardedHeaders.insecure`, and do not put
  addresses the internet can reach in `forwardedHeaders.trustedIPs`.
- **An AWS Application Load Balancer** appends by default: `PROXY_HOPS=1`
  with it alone in front.
- **Two proxies** (a load balancer, then nginx): the inner one should append
  exactly once, so the header reaches Recipe Room as `…, client, load-balancer`;
  the outer one may replace or append. That is the default, `2`. Each
  further proxy that appends adds one.
- **No `X-Forwarded-For` at all**, as when port 8787 is open directly: every
  request looks like one person, and the limits are shared by everybody.

**Cloudflare in front.** Recipe Room takes the person's IP from `CF-Connecting-IP`
in two cases:

- the address it read from `X-Forwarded-For` (as above) is in Cloudflare's
  published ranges — so your own proxy must pass Cloudflare's address
  through as described, not a header the client wrote;
- or the request carries `X-Origin-Secret` equal to `ORIGIN_SECRET`. Add a
  request header rule in Cloudflare that sets it to a long random value,
  and put the same value in `ORIGIN_SECRET`.

Otherwise it uses `X-Forwarded-For` as above.

## The first opening

`setup.sh` writes `SETUP_TOKEN` and ends by printing the setup link,
`https://app.example.com/setup?token=…`. Open it once the stack is up:

1. **Email.** SMTP or Resend and the sender, with "Send a test email",
   which saves what you typed and sends one to the address under it. Or
   "Skip for now": the screen says what won't work without email —
   invitations, notifications and password reset links — and that you can
   still invite people by link.
2. **Your account.** Name, email and a password of 12 characters or more.
   With `OWNER_EMAIL` set, the email is that one and cannot be changed.
   "Create account" makes it the server's owner, marks its email
   confirmed and signs you in. No email is sent and no command is needed.

If an account already has that email — somebody signed up with it before
you — it is taken over: your password, its email confirmed, and every
session, token and sign-in it had ended.

The link stops working the moment the server has an owner, however it got
one, and the server answers "This server already has an owner". The token
travels in a header, never in an address, and the page takes it out of the
address bar as it opens. Ten wrong tokens from one address in a quarter of
an hour, and that address waits. Until there is an owner the app prints
the link in its log on every start, so `docker compose logs app` finds it
again.

**Keep the link to yourself**: whoever opens it first is the owner. With
the link armed and `OWNER_EMAIL` empty, nobody can claim the server by
signing up, so there is nothing to race for. Without `SETUP_TOKEN` there is
no setup screen and the server behaves as below.

## The owner from the command line

With `OWNER_EMAIL` set, only that address can sign up while nobody owns
the server. The email it gets asks you to choose a password, and doing so
makes you the owner. Everybody else is told sign-up is closed. The address
is matched without regard to case. Only the app's own start reads it: a
migration run by hand leaves the server's address as it was, and if a
restart empties it before anybody owns the server, the log says so.

**With `OWNER_EMAIL` empty and no `SETUP_TOKEN`, the first account to
confirm its email owns the server**, whoever it is, and sign-up closes
after it. (With a `SETUP_TOKEN`, sign-up stays closed until the setup link
is used.) Then become the
owner before anybody else can reach the server. Its name is in the
Certificate Transparency logs minutes after Caddy gets a certificate, and
people watch them for new servers. Until you are the owner, let only your
own IP reach port 443; port 80 can stay open for the certificate.

Either way, Google, Apple and GitHub never make the first account, and
their buttons appear only once the server has an owner.

Without mail nobody can confirm, so name the owner from the machine:

```bash
docker compose exec app node --conditions=compiled server/dist/instanceOwner.js you@example.com
```

Sign up with that address first. The command shows the account's name and
when it was made, and asks before it does anything (`--yes` skips the
question). It then makes the account the owner, marks its email
confirmed, clears its password, signs it out everywhere, and prints a reset
link to this terminal, valid for an hour. Open it and choose a password.
The link is not written to any log.

The same command brings back a server whose owners can no longer sign in.
It refuses a server that already has an owner who can: owners add other
owners in Server settings.

When no mail is set up, nobody owns the server yet and there is no
`SETUP_TOKEN`, the app's log says so on every start, with this command.

## Versions and updates

This fork builds its own source, including on `main`. The inherited version
number in `server/src/version.ts` is not evidence of a published fork image.
`GIT_SHA` identifies the revision; `/health` reports its first seven characters.
The app and worker use one local image, `recipe-room:<full-commit>`.

### Updating

From a clean checkout of this fork on `main`, after an off-machine backup:

```bash
git remote get-url origin             # https://github.com/declancowen/tuff.git
git fetch origin
git merge --ff-only origin/main
scripts/update.sh --dry-run
scripts/update.sh --yes
```

The updater never checks out a tag or changes Git. It refuses a non-descendant
source revision (downgrades/branch changes require manual recovery review), dirty source and
version arguments that do not match the checkout. It builds both services from
the same source while the old containers serve. A failed build changes no
running container or `.env`. After a successful build it records `GIT_SHA`,
`RECIPE_ROOM_VERSION` and the source compose files atomically, then starts the local
image with `--no-build --pull never`. It verifies both the running version and
commit, and that app and worker have identical image IDs. Custom compose
overrides require manual review; the supported Traefik overlay is retained.

The app backs up before migrations and refuses to migrate if that backup fails.
The updater waits past its ordinary five-minute deadline while the app reports
a backup or migration in progress. `RECIPE_ROOM_UPDATE_WAIT` controls that deadline.
If verification fails it prints log and recovery commands. **Migrations only
move forward**: restore a pre-update dump with `scripts/restore.sh` before
running older code. Keep previous images and off-machine backups until verified.

### Manual source builds

```bash
GIT_SHA=$(git rev-parse HEAD) docker compose up -d --build
```

`docker-compose.prod.yml` itself builds this fork; the build overlay remains
compatible with existing `.env` files. Do not run `docker compose pull` as an
application update. It is source checkout plus rebuild that changes this app.

### Hearing of a fork release

Setup writes `UPDATE_CHECK=off`: source updates follow Git. If explicitly
enabled, the worker queries only
`https://api.github.com/repos/declancowen/tuff/releases/latest`, once daily,
with `User-Agent: RecipeRoom/<version>`. It sends no token or server identifier.
Failures or no published release produce no notice. Upstream cached release
URLs are cleared by migration 532 and rejected by the server and web client.
A post-update notes link is shown only for a release actually heard from this
fork; a source build does not invent a release page from its inherited version.

The release workflow is repository-aware and can publish fork-owned GHCR images
when the owner deliberately cuts a valid tag. No published fork image, registry
permission, signing verification or release service is claimed by this setup.
If using a future artifact manually, verify its repository, digest, cosign
certificate and provenance for `declancowen/tuff` before configuring it.
The supported install/update route continues to build source.

## Backups

### Before every migration

When the app starts and the database has migrations it hasn't applied —
after an update, almost always — it backs the database up first, with
`pg_dump` in Postgres's own format, into the `db-backups` volume:

```
/backups/recipe-room-1.2.0-m301-20261120-101500.dump   # the version it ran before, its newest migration, the date and time (UTC)
```

- **Only when something is pending.** A restart of the same version takes
  no backup. Nor does a new database on its first start.
- **One per update.** The pending migrations go in one transaction, so one
  that fails leaves the database as the backup has it. If the app is
  started again after that — its restart policy does it every minute — it
  uses the backup it already took instead of taking another, and says so.
- **A failed backup stops the start.** If the dump fails or comes out
  empty — a full disk is the usual cause — no migration is applied, the app
  doesn't start, and its log (`docker compose logs app`) says why and what
  to do. The database is as it was, so going back to your old
  source image is safe (set its `GIT_SHA` and use `--no-build --pull never`). Compose stops the old container before it starts
  the new one, so the server is down until you do one or the other; the
  app's restart policy keeps retrying, and each try applies nothing.
- **When a backup can't be kept or made, the app migrates without one and
  says so** in its log and in Server settings: when `/backups` isn't a
  volume (a compose file from before this, or a platform that gives the
  container no volume there), since a backup there would be lost with the
  container; and when the database runs a newer major version of Postgres
  than the image's `pg_dump` (17), which can't read it.
- **Kept 30 days**, and the newest two always, whatever their age. Older
  ones are deleted when the app next migrates. `BACKUP_RETENTION_DAYS` in
  `.env` changes it.
- **`SKIP_PRE_MIGRATION_BACKUP=1`** in `.env` migrates without one, for a
  server whose database is backed up some other way. The log says no backup
  was taken. **On Railway**, the template sets it: the container's disk
  doesn't outlive a deploy, a service gets one volume, and Railway's own
  Postgres backups are the backup there.

To list them, or copy one off the machine:

```bash
docker compose exec postgres ls -l /backups
docker compose cp app:/backups/recipe-room-1.2.0-m301-20261120-101500.dump .
```

They live on the same disk as the database. They undo an update that went
wrong; they don't protect you from losing the machine. Copy them, or the
backups below, somewhere else.

### Restoring one

One command, with the backup's name:

```bash
scripts/restore.sh recipe-room-1.2.0-m301-20261120-101500.dump
```

It checks the file is a whole dump before it changes anything, stops the
app and the worker, renames the database to
`tracker_before_restore_<date>`, and restores the backup as `tracker` with
`pg_restore --create`, so the database's own settings and rights come back
with it. Nothing is dropped: if the restore fails, or you stop it with
Ctrl-C, the database is renamed back. It works on the compose project
`.env` names, whatever `COMPOSE_PROJECT_NAME` your shell has, and says
which before it starts. Select the fork source commit that ran when the backup
was taken; the version in a dump name is not enough to identify a fork commit.
Set `GIT_SHA` in `.env` to its full commit and reuse the retained image with
`docker compose up -d --no-build --pull never`, or rebuild that exact source.
Once verified, drop the old database with the command `restore.sh` prints:

```bash
docker compose exec postgres dropdb -U tracker tracker_before_restore_20261120_103000
```

`update.sh` prints recovery guidance if verification fails. The app log names
the pre-migration dump; pass that filename to `scripts/restore.sh`.

### Whenever you like

The database, in Postgres's own format:

```bash
mkdir -p -m 700 backups
(umask 077; docker compose exec -T postgres pg_dump -U tracker -d tracker --format=custom > backups/recipe-room-$(date +%F).dump)
```

The attached files, when they are on the `uploads` volume:

```bash
docker compose cp app:/data/storage backups/recipe-room-files-$(date +%F)
```

And `.env`, which holds the database passwords and the push key.

To restore onto a new machine: clone this fork, select the exact source commit
from the backup's date and copy `.env` across. Set its `GIT_SHA` to that full
commit, then run `docker compose up -d --build` once so the database and roles
exist. Restore files and the dump, then restart the matching image:

```bash
docker compose cp backups/recipe-room-files-2026-01-31/. app:/data/storage
docker compose exec -u root app chown -R node:node /data/storage
scripts/restore.sh backups/recipe-room-2026-01-31.dump
docker compose up -d --no-build --pull never
```

`restore.sh` takes a file on this machine as well as a name in the
`db-backups` volume, and does the same with it.

## Rotating the secrets

Change a secret when it may have leaked. Each one is a line in `.env`,
then `docker compose up -d`.

- **`APP_DB_PASSWORD`, `WORKER_DB_PASSWORD`**: change the line. The app
  sets the role's new password when it starts.
- **`POSTGRES_PASSWORD`**: Postgres read it once, when the volume was made.
  Change it in the database first —
  `docker compose exec -T postgres psql -U tracker -d tracker -c "alter role tracker password 'NEW'"` —
  then in `.env`.
- **`JWT_SECRET`**: change the line. Everybody is signed out and signs in
  again; apps and agents keep working, since their tokens are not signed
  with it. If the server has no `ENCRYPTION_KEY` yet, set one first (next
  item), or second factors and GitHub and Slack links stop working:
  without it they are encrypted with a key from `JWT_SECRET`.
- **`ENCRYPTION_KEY`, the first time**: add it, run `docker compose up -d`,
  then move what is already stored onto it:

  ```bash
  docker compose exec app node --conditions=compiled server/dist/reseal.js
  ```

  It prints how many it moved. After that, `JWT_SECRET` can be changed on
  its own.
- **`ENCRYPTION_KEY`, changing it**: move the old value to
  `ENCRYPTION_KEY_PREVIOUS`, put a new one in `ENCRYPTION_KEY`, run
  `docker compose up -d`, then the same `reseal.js` command. When it has
  moved everything, delete `ENCRYPTION_KEY_PREVIOUS` and run
  `docker compose up -d` again.

Something the server can no longer open — after a key was lost rather than
rotated — is counted by `reseal.js` and left alone. A person whose second
factor cannot be opened can still sign in with a recovery code, then turn
the factor off and on again. A GitHub or Slack link that cannot be opened
has to be connected again, and so does mail saved in Server settings: until
then no email is sent, and the log says so once.

**Browser push** is affected too, when the server made its own push key:
it is kept encrypted, and one that will not open turns browser push off.
The log says which key sealed it — `JWT_SECRET`, or an `ENCRYPTION_KEY` by
a short id — so the fix is to put that key back (`ENCRYPTION_KEY_PREVIOUS`,
or the old `JWT_SECRET`) on both the app and the worker and run
`reseal.js`; push comes back within a minute. If the key is lost, start
again with a new pair:

```bash
docker compose exec -T postgres psql -U tracker -d tracker -c "delete from instance_push_key"
docker compose restart app worker
```

Restart both the app and the worker. Everyone then has to turn
notifications on again.

## Logs and health

```bash
docker compose ps                 # all four should be running
docker compose logs -f app worker
curl -s https://app.example.com/health   # "version" is the running release
```

Nothing watches the worker for you. If it stops, emails, notifications
and deletions quietly wait, so check it now and then, or point your own
monitoring at `docker compose ps worker`.
