# Recipe Room old-name removal: council evidence

Base: `9d5c96865490544b1672bc8ee4c281a6809fe219` (the coordinator's live baseline).
Implementation head reviewed and tested: `bf2df163de9117d42dcb7dba81d3e85de689952f`.
Implementation tree: `8cc1a3588e660010d3136b46688ebe7b1f93e045`.
A documentation-only follow-up records this immutable implementation ID; the final branch head is reported by the coordinator handoff and `git rev-parse HEAD`.
Scope: server, web, shared schema, e2e, docs, scripts, README and necessary runner/plugin sources. Desktop, iOS and CI remain separate owners. No live requests, push, merge, pull request or deployment.

## Audit before edits

The companion `old-name-inventory.tsv` records all 2,525 baseline matched lines in 496 files, with file, line, category, decision and excerpt. The final `old-name-remaining.tsv` records 946 lines in 202 files, including history, excluded owners, natural-language substrings and explicit legacy fixtures. Categories follow the requested five-way classification. Mixed lines retain their real external addresses or durable tokens while their surrounding prose changes. Generated output is regenerated from the classified source.

| Class | Uses | Decision and removal condition |
| --- | --- | --- |
| 1: Change outright | Product words/comments, internal symbols and module filenames, translations' internal keys, test fixture names and example domains, user agents, download filenames, calendar product id, docs | Change to Recipe Room and the surrounding spelling convention. No compatibility lifetime. |
| 2: Change and accept old | OAuth advertised/returned scope; desktop bridge; browser keys containing the old name; archive manifest filename/format; import API addresses; drag MIME; signed webhook header; backup filenames; shell environment names; page metadata/header names | Write/advertise the new name; accept old input at the owning adapter. Drop old scope/skill/API/header only after connected clients and callers are inventoried and retired; old archive/backup readers must last as long as files can be restored; old bridge until installed builds have retired; storage fallback only after all supported profiles migrated. |
| 3: Keep with reason | Applied migrations and database functions; persisted import source/origin and webhook shape; sealed-secret/derived-key labels; desktop sign-in label; authentication/board cookie names; Android push channel; active import temporary filenames; registered GitHub application slug; existing cross-tab renewal lock | These invisible values carry existing state or clients. Changing them needs a separate versioned migration, coordinated client rollout or measured retirement. No migration here; rollback must read new writes using the old schema and identities. |
| 4: Required attribution/history | LICENSE, upstream copyright, fork statement, CHANGELOG and earlier review/audit files | Preserve authorship and history permanently. |
| 5: Repository outside scope | `declancowen/tuff` GitHub/source/raw/release/clone URLs and provenance; real upstream repository/package references | Keep until the repository or external package is actually renamed. Never invent a new download location. |

Excluded ownership is recorded per matched line; the desktop and iOS agents receive the canonical names below. An unrelated substring such as “stuffed” is not a brand occurrence and stays.

## Decisions and rejected options

- Keep database source/origin values and functions. Rejected: mass rename or historical migration edits, which break old workers and prevent rollback.
- Keep key derivation and desktop code labels. Rejected: a branding substitution that makes existing sealed secrets or installed-app challenges unreadable.
- Translate compatibility at existing public adapters. Rejected: a second storage/auth implementation or permissive protocol parser.
- Preserve the database schema. Rejected: a migration only to remove an invisible name.

## Desktop adoption contract

The web adapter is `web/src/data/desktopBridge.ts`. The canonical bridge is
`window.recipeRoomDesktop`; it accepts the installed `window.tuffDesktop` with
all existing methods. A new desktop build should expose **both names for the
same API** during the rollback window, because the baseline site knows only the
old bridge. Keep the trusted-origin/main-frame checks.

| Surface | New desktop spelling | Compatibility requirement |
| --- | --- | --- |
| Bridge | `recipeRoomDesktop` | Also expose `tuffDesktop` until rollback and old-site support retire. |
| IPC | `recipe-room:auth-start`, `recipe-room:auth-wait`, `recipe-room:auth-link`, `recipe-room:auth-code`, `recipe-room:auth-cancel`, `recipe-room:command`, `recipe-room:close`, `recipe-room:chrome` | Change main and preload together; the web method names and payloads stay the same. Installed old apps keep their own old channels. |
| Preload arguments | `--recipe-room-origin`, `--recipe-room-version` | Main/preload must agree; old packaged apps remain unchanged. |
| Development URL | `RECIPE_ROOM_URL` | Read `TUFF_URL` as a temporary alias for existing launch automation. |
| Offline retry | `recipe-room-desktop:retry` | Update the offline page and main handler together. |
| Sign-in hash label | **Keep `tuff-desktop-code` now** | Both baseline server and installed client derive it. `recipe-room-desktop-code` needs an explicit versioned challenge protocol on both sides; a blind substitution breaks sign-in. |
| Browser storage | New product-named keys use `recipe-room:` / `recipe-room.setup-token` | The web migrates old keys on read. `session`, device keys, `tracker:draft:*`, IndexedDB, service-worker URL/scope and push registration stay stable. |
| Electron storage | Keep product name `Recipe Room`, current app ID, userData/sessionData root and `window.json` | Preserve the current Chromium profile. No profile-directory rename or deletion is needed. Upstream Tuff Desktop's separate data is not automatically migrated. |
| Sign-in deep link | Keep `reciperoom-desktop` | Already branded and part of installed-client routing. |

No desktop, iOS or CI file was changed by this branch.

## Proof and checks

All requests were local on app port 8831 and an isolated PostgreSQL 16 database
on port 5491. Baseline code was a `git archive` of the exact base, with its own
installed dependencies and built web assets. There was no request to the live
Recipe Room server. Only processes created by this task were stopped.

| Thing already in use | Actual proof |
| --- | --- |
| Signed-in browser | A session created by baseline code rendered the baseline app, remained signed in on the final branch (`/api/me` 200), refreshed 200 and remained signed in again after rollback. |
| Settings and real composer draft | Dark theme, the old My Tasks fold key and service worker survived. A real channel was created on the baseline and text was typed into its actual composer. The saved draft rendered unchanged on the new build, then unchanged again on the baseline after rollback. Entry assets changed baseline → new → baseline, confirming different builds were loaded. |
| Existing OAuth MCP registration/grant | A client registered and authorized by baseline code called MCP before/after upgrade. Its original registration refreshed with `scope=tuff`, received `recipe-room` on the new server and called MCP with the successor. The same refresh chain later worked on baseline again, returning its original scope spelling. |
| New OAuth MCP client | Registered on the new server with `recipe-room`, authorized, received that scope and called `list_projects` successfully. Metadata advertises only the new scope. |
| Existing API token | A baseline-issued token called MCP on the new server and again after rollback. No token was reissued to make this pass. |
| Installed desktop web integration | Both bridge names have direct adapter tests. The new built page was mounted with the old bridge before its scripts ran: it set the Mac frame attribute, subscribed to native commands and called native chrome. Server auth tests keep the original desktop code derivation and handoff checks. Native binary/window-button delivery is owned by the desktop agent and was not claimed here. |
| Old archive | An actual baseline workspace export was uploaded through the new import API, prepared and imported by the new worker. Its project content matched; persisted source stayed `tuff`. The old build then read the imported project on the same database. Both manifest names/formats have direct reader tests; hostile archive and tenant-isolation variants pass. |
| Old signed webhook | Both signature headers passed through the actual incoming HTTP route and each created one task. Invalid MACs are rejected by direct validation tests. |
| Calendar/public links | Existing URL and UID/key identities were retained; calendar-feed and key/auth suites passed. Only calendar product ID and download name changed. Public-board cookie identity is unchanged. |
| Push/PWA | Same `/sw.js`, scope, cache identity, origin/profile and registration survived browser upgrades and rollbacks. The same database-kept VAPID key opened on each start. Push suites cover existing registrations through session refresh. Real APNs/FCM/web-push network delivery was not attempted. |
| Database rollback | Baseline started twice on the same database and storage with `MIGRATE_ON_START=1`, reporting `schema already current`. The ledger contained 461 applied files; no migration file or database function was changed or added. Existing auth and newly imported content remained readable. |

Final checks:

- `pnpm generate` and `node agent-plugin/build.mjs`: passed; generated outputs were not hand-edited. `node agent-plugin/build.mjs --check`: passed.
- `pnpm typecheck`: passed after correcting the new test storage fixture to implement the complete `Storage` interface.
- `pnpm build`: passed. Existing bundle-size warnings remain.
- Web unit suite: 269/269; final focused browser compatibility recheck: 12/12.
- Shared-schema suite: 113/113.
- Full runner suite: 520/520. Additional runner compatibility, plugin and install/update batch: 18/18.
- Focused server contract batch: 96/96. Auth/snapshot/workspace rerun: 50/50. Incoming-hook suite: 44/44, including old/new HTTP signatures. The original broader run had 263 tests, 249 pass and 14 fixture/environment failures; those affected files were rerun successfully. A whole-server-suite pass is not claimed.
- Biome changed-file check: 344 files checked, 29 formatted; final check: 345 files checked with no fixes and exit 0.
- Branch AST coverage: 312 code files are equivalent after brand normalization; 37 changed adapters/fixtures plus six new adapters/tests were manually traced. Generated/documentation artifacts and the three old-to-new module moves are separately accounted for in `old-name-diff-coverage.tsv`.
- Fallow 4.1.0 full inventory: 4,434 baseline → 4,429 current; default error-severity findings 717 → 714; duplicate groups 431 → 431. Full and production scans exit 1 with existing advisory debt; duplication and health commands exit 0. Changed audit exits 1 because renamed identities are attributed as new; this is not represented as a passing analyzer gate. Detailed dispositions are in `.audits/old-name-fallow.md`.
- No analyzer configuration, suppression, threshold, dependency, migration, or protected-owner file changed. No live release, push or PR occurred.

## Repository rename

The repository remains `declancowen/tuff`. Rename it only as a separate owner
action. Update clone/raw/API/release/source links, exact release-URL validators,
Docker OCI labels, docs, local remotes, setup instructions, plugin preparation
source markers, runner package metadata and release/CI provenance together.
Check any registry/package publication and external webhook/app configuration
independently; a repository rename does not publish a new package.

GitHub documents redirects for web traffic and old clone/fetch/push URLs, with
exceptions for project-site URLs and reusable Actions. Reusing the old repository
name removes its redirects. Those redirects do not rewrite our exact-string
validators, source-marker comparisons or provenance subjects. Raw/API/release
asset consumers should therefore be verified individually before changing their
allowlists. Source: [GitHub repository rename documentation](https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository).

## Rollback

Restore the baseline app/server assets and restart on the same database and storage with the same environment secrets. There is no planned database migration to reverse. New browser aliases must not discard legacy values during the rollback window. Newly emitted names in downloaded files require the new reader; existing archived files retain acceptance.

## Retention decisions and removal triggers

| Retained value or alias | Why it remains | Earliest safe removal |
| --- | --- | --- |
| Old OAuth scope, import API and skill URL | Existing connectors and saved external clients | After every supported client has migrated and old configurations are retired. No fixed-date expiry. |
| Old archive and backup readers | Earlier exported files may be restored years later | Only when those formats are explicitly no longer supported; otherwise keep indefinitely. |
| Old browser key reader | Profiles may return after a long absence | After all supported profiles migrated; legacy copies are retained during rollback. Clearing a value clears both names. New changes during rollback may use the last legacy setting value; sessions/drafts keep their original keys. |
| Old bridge and runner error-code readers | Installed apps/runners and stored runs remain | After those binaries and history formats retire. New desktop must keep the bridge alias while baseline rollback is supported. |
| Old signature header and webhook shape input | External senders have saved configurations | After sender configurations migrate. The database shape remains old independently. |
| Seal/key/preview labels and desktop hash label | They identify current ciphertext, signatures and challenges | A separately designed versioned migration with both sides upgraded; not a cosmetic rename. |
| Applied migrations and SQL function identities | Ledger integrity, worker compatibility and rollback | Never rewrite applied files. Future aliases require a separate safe schema transition. |
| Stored import source/origin, active temp-copy names | Old workers, deduplication and disk accounting | After rollback ends, active jobs/copies drain, and all readers support a coordinated data transition. |
| Cookie identities and shared renewal lock | Existing cookies, in-flight sign-ins and open old tabs | After their supported lifetimes/old tabs end and a staged replacement protocol exists. |
| Android push channel and Kotlin package | Installed notification channels and current generated-code consumers | After the respective client owners migrate them. |
| Traefik fallback and Docker volume label | Existing resources retain their identity | Per-install operator migration; new setup writes a canonical router/project name. |
| Registered GitHub app slug | It is an external installed app identity | Only after the provider-side rename/installation migration is verified. |
| Upstream attribution, contacts and history | Licence/provenance and truthful external ownership | Keep permanently. |
| Repository/package URLs and provenance | The real repositories/packages still have these names | Coordinate their actual external rename first, then update and verify consumers. |

## Gaps and open questions

- The coordinator still owns integration, the separate desktop/iOS/CI work, council review and production release. This branch has no release authorization.
- No real native desktop installer, phone home-screen installation or push-service delivery was tested. Web/native-adapter, storage, registration and server behavior have the evidence above.
- Docker is unavailable here. Install/update scripts were tested with isolated mock processes; actual Compose interpolation/container recreation remains an integration check. Existing project/volume identities were intentionally retained.
- The full server and full browser e2e suites were not run. Meaningful affected contracts and the cross-build local journeys were exercised; the coordinator can run broader integration checks after merging the other agents' changes.
- Fallow has no repository-adopted policy. Its default gates still fail on inherited debt and name/route attribution; no suppression or threshold change was used to hide that. Existing large import/agent controllers remain outside this rename's refactor scope.
- No uncertain durable identity was renamed merely to reduce the occurrence count. The baseline and remaining-use inventories include natural-language substrings and excluded-owner files, so their totals are not counts of user-visible branding.
