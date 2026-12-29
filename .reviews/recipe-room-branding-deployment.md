# Review: Recipe Room identity and fork-owned deployment

## Project context

- Repository/origin: `https://github.com/declancowen/tuff.git`; upstream `usetuff/tuff` retained for provenance.
- Branch: `t3/apply-recipe-room-identity-and-fork`.
- Base: `33986f577e3f75d00060a0b56a6baf6ceebe5fe9`.
- Date: 2026-12-29. Stack: Node/Hono, React/TypeScript, Postgres 17, Docker Compose, Electron.
- This isolated checkout predates the parent's final layout sweep. The parent integrates layout, email/error catalogs and functional auth separately. Nothing here certifies that future merged tree.

## Scope and ownership

- Public/auth mark, browser/document titles, public-footer identity, PWA/favicon/splash/38 launch images, all 16 web languages (28 changed catalogs each), non-email server display/agent text, desktop package identity/offline page/icons, maintained onboarding/API/deployment docs and issue forms.
- Setup, trial, production compose, source updater/restore guidance, release workflow/CI regression wiring and fork-only release metadata validators plus additive migration 532.
- Exact official Heroicons source and MIT notice are checked in. `scripts/icons.mjs` is the generation owner; the old web generator delegates to it. `BrandMark` is generated and consumes existing accent tokens. Desktop uses a real 1024px derivative for its 16–1024px ICNS resources and 256px ICO.
- Email templates, server error catalogs/callsite copy and TOTP/auth/desktop protocol behavior are other workers' responsibility. No functional auth, bridge, stored key, database-role name, package namespace, cookie, protocol or archive filename was renamed here. OAuth `resource_name` is display text only.

## Status

Scoped source review complete with the Docker and platform verification limits below. Risk: medium for deployment orchestration and additive metadata migration; low for display-copy/assets. No confirmed blocking defect remains in this scoped patch. This is not a repo-wide clean audit or approval to deploy.

## Turn 2 — escaped identity/source findings, 2026-12-29

Follow-up target: this same isolated branch after `94accb68aaa5767d10a1c3c969b515142e65d6ab`; no parent checkout or pending locale catalog was edited. Parent integration of the layout, auth, email and locale work remains separate.

Staged source/assets/docs fingerprint (excluding review/audit ledgers): `10f78636f3ceedb9231a7590a745e31a2518972a85e8eadf8b69a50583e6ec4f`. Reviewed HEAD: `94accb68aaa5767d10a1c3c969b515142e65d6ab`.

### Imported findings and dispositions

| Finding | Status | Class | Stronger proof |
| --- | --- | --- | --- |
| RR-F1: service-worker fallback still said Tuff | Resolved | Variant state / fallback output | Execute the actual worker push handler with absent, unreadable, primitive, missing, empty and non-string titles; preserve valid payloads and stronger existing notifications. |
| RR-F2: plugin manifests/icons still used old identity | Resolved | Generated-artifact freshness | Follow each real marketplace entry to its manifest, MCP configuration, licensed bitmap and built hook; compare each icon to the canonical generated asset. |
| RR-F3: Recipe Room setup installed upstream marketplace/package code | Resolved | Source authority / installed-artifact mismatch | Execute copied commands with the real preparation step and controlled source fixture; install real local bundles with both installed CLIs in isolated profiles. |
| RR-F4: runner CLI still displayed Tuff | Resolved | Derived output / compatibility | Sweep runner messages and generated hooks, keep transport/config IDs, exercise CLI and source service commands plus full runner regressions. |
| RR-F5: renamed desktop app-data path escaped the runner session-store guard | Resolved in this follow-up after explicit parent authorization | Preservation / admission boundary | Recognize new and all legacy app directory names in macOS/Linux/Windows paths; test denial plus allowed siblings and actual native readers. |

The previous review followed the primary web/desktop artwork and display catalogs but did not trace every independent fallback, manifest and installer resolver. Typecheck/build and matching prose did not prove that the installed artifact came from the fork. This was a coverage miss. The prevention proof now starts from each acquisition mode: worker event fallback, marketplace resolution, generated bundle, copied shell command, source service launcher and retained native app-data location.

### Implementation and ownership

- The shipping worker defaults to Recipe Room and normalizes missing/invalid titles. A sibling VM case found an existing `fr` reference that threw when Join actions were generated; the handler now uses its existing normalized language. Payload titles, localization, badge, tag/replacement priority and Join links otherwise retain their behavior.
- Claude/Codex/personal-OAuth plugin display metadata now says Recipe Room, with this fork's source/documentation URLs and official Heroicons PNG/MIT notices. Vendor privacy/terms/directory claims were removed. Technical `tuff` IDs and hook tool names remain intact; marketplace identity is `recipe-room` to distinguish it from stock upstream. `pnpm icons` refreshes the plugin derivatives too.
- `agent-plugin/prepare.mjs` prepares this checkout for an explicit HTTPS origin (localhost HTTP allowed), writes literal MCP URLs for all three variants and bakes the same origin into both bundled hooks. Existing token/server-file and foreign-MCP-URL checks remain authoritative. It uses no network or credentials, rejects unrelated/symlink output and replaces only its own generated directory. The CLI entry handles macOS `/tmp` path aliases correctly.
- Raw MCP files are documented templates with a reserved `.invalid` placeholder. The app offers prepared local-marketplace commands, including self-hosted Codex, instead of a false external marketplace. The commands verify a dedicated clean `main` checkout of `declancowen/tuff`, prepare before touching credentials, then install the local bundle. Cursor/Other retain manual MCP setup rather than a dead plugin offer.
- Runner commands use the same fork source checkout; the runner requires `--server`, `TUFF_URL` or a saved server instead of silently choosing the hosted service. Services retain their exact Node/source paths and never repull `@usetuff/runner`. The package name, executable alias, service/config names, tokens and namespaces remain compatible. Onboarding distinguishes the current fork from upstream history and unpublished artifacts.
- Parent explicitly authorized RR-F5 as a necessary rebrand preservation fix. `APP_STORE` now recognizes Recipe Room/Recipe Room Dev, Tuff/Tuff Dev, and Tuff Desktop/Tuff Desktop Dev in macOS Application Support, Linux config and Windows AppData Roaming/Local. Existing browser/session-store alternatives stay intact. The trace also found native Read/Grep calls skipped the command policy; their quoted paths now go through that same existing read/session-store judgment, without executing a command or reading user file contents. Ordinary sibling files, case/path normalization and ordinary trial reads are covered. No credential format, auth protocol or cryptographic algorithm changed.

### Verification

- Actual installed `claude` and `codex` CLIs: both added and installed `tuff@recipe-room` from a prepared local directory in temporary isolated config profiles. Repeat adds/installs succeeded. Claude reports its local source loading in place for the next session/reload; Codex's installed MCP URL was checked after re-preparing for a different origin and matched the changed origin. No production server, real credential, account, service registration or global CLI configuration was used.
- Claude marketplace and agent manifest validation passed with no errors/warnings; personal variant strict validation also passed with no errors/warnings after removing the inherited unsupported `categories` field. The personal OAuth flow itself was not authorized against a live deployment.
- `pnpm test:plugins`: 3 passed. Asserts manifest resolution, real MCP URLs, official licensed bitmap, stable tool IDs, current bundled helper behavior, configured origin versus a foreign URL, repeat preparation, and invalid/unrelated/symlink input refusal.
- Web suite: 250 passed. Final source-command/worker batch: 4 passed after the final instruction ordering change. It executes the actual copied snippets with controlled Git/CLI boundaries, checks first/repeat source setup, refuses an upstream remote without changing saved credentials, and verifies source runner/service arguments. Worker tests execute `web/public/sw.js` in a VM and await the real push handler.
- Full runner suite before RR-F5: 516 passed. After RR-F5, focused legacy/new-path plus ordinary-tool cases: 3 passed. Final full runner suite after RR-F5: **517 passed**, with bounded concurrency 2. The initial broad run exposed technical test names that must remain unchanged; those fixtures were corrected, and no technical MCP/tool identifier was renamed. A timing-sensitive stop test failed under the first heavily parallel run, passed individually, and passed in the successful bounded-concurrency full run; no assertion or product stop behavior was weakened.
- Workspace typecheck and production build passed. Existing Rollup annotation/chunk-size warnings remain. Node syntax, generated-hook freshness, scoped Biome and whitespace checks passed. Runner files are plain Node sources; there is no separate compile step.
- Local evidence: `/tmp/rr-followup-{source-command-tests,plugin-tests,push-tests,runner-final,runner-focused,stop-regression,web-tests,typecheck,build,biome}.log`, `/tmp/rr-app-store-tests.log`, `/tmp/rr-cli-*.log` / manifest JSON, and the temporary isolated profiles named in `/tmp/rr-plugin-cli-root`.

### Final static inventory

Fallow 4.1.0 was refreshed after the final source changes: full inventory 4,422 findings (723 default error severity); production dead-code 1,009 (789 default error severity); duplication 433 groups / 15,265 duplicated lines / 4.63%; health 667 cognitive, 401 cyclomatic and 2,001 static-estimated CRAP candidates. Full and production commands exit 1 with findings; duplication and health exit 0. Reports are `/tmp/rr-followup-fallow-{full,production,duplication,health}.json`. No analyzer configuration, suppression, baseline or threshold changed. These are advisory inventories, not a clean repo-wide gate or measured runtime coverage.

### Review synthesis and remaining boundaries

Separate correctness and maintainability passes traced template → preparation → marketplace → installed source, runner prompt/messages → bundle → CLI/service, and app identity → native data-store path → command/native-reader policy. The preparation script owns configuration/atomic output replacement; web helpers only construct source-based instructions, and guards reuse their existing policy owner. Removed an unnecessary exported checkout constant. No new provider, registry, service, dependency, baseline, suppression or threshold was introduced.

The parent must integrate this commit with its newer tree and run combined checks. Docker, signed desktop packaging, live OAuth, real push delivery, production deployment and all physical clients remain outside this bounded validation. Private production settings remain the owner's configuration. This follow-up does not certify a clean repository-wide Fallow inventory.

## Turn 1 — correctness and safety pass

Staged source/assets/docs fingerprint (excluding review/audit ledgers): `4824eaa278823272ee68f505e8e1e86e665735e74ace5da9db4ec924c35fa5a6`. Reviewed HEAD: `33986f577e3f75d00060a0b56a6baf6ceebe5fe9`.

- **RR-D1, resolved:** inherited `VERSION=1.12.0` caused normal setup/trial/compose to select stock upstream. Production compose now builds the fork even when used directly, the compatibility build overlay agrees, and setup/trial always build this checkout. No image-registry fallback exists. App and worker share build context, arguments and image.
- **RR-D2, resolved:** update destinations were split across server, browser and a database URL constraint. Checker, web validator and new constraint all allow only `declancowen/tuff` releases. Migration 532 clears cached upstream notices without editing migration history. Server reads reject stale upstream URLs too. A source version does not manufacture a release-notes link: notes require a verified matching fork release from the worker. Setup writes `UPDATE_CHECK=off` for the source workflow.
- **RR-D3, resolved:** source updates needed both source identification and failure guarantees. The updater builds before editing `.env` or replacing containers; refuses dirty/non-descendant source, mismatched version arguments and unknown compose overrides; preserves the supported Traefik overlay; writes metadata atomically; starts with `--no-build --pull never`; verifies version plus commit and equal app/worker image IDs. Recovery points to the server's backup and a retained source image. Restore guidance no longer chooses an upstream tag from an inherited version number.
- **RR-D4, resolved during review:** a wildcard Traefik match could have silently discarded unrelated custom overlays. Only the two supported exact Traefik compose combinations are accepted. The custom-override refusal and retained-overlay success have separate tests.
- **RR-B1, resolved:** old artwork had several generation paths and stale raster derivatives. The exact official `chat-bubble-bottom-center` path now drives every derivative. No text lines, disc or tick are added. The full original MIT notice ships in web public files and desktop assets. Legal AGPL/copyright/history are preserved.
- **RR-B2, resolved:** app-selected dark/light themes must work independently of the OS. Inline `BrandMark` takes `--accent`; both startup PNG themes and all iOS launch images are generated. PWA icon URLs advance to version 3. Auth, public pages and title fallbacks use Recipe Room, while custom workspace/project brands retain their owners.
- The name replacement preserves all catalog template interpolations and identifiers, including keys such as `openTuff`. Remaining `Tuff` tokens in web catalogs are technical key names. Korean final-consonant particles and Turkish suffixes were adapted for Recipe Room. This is not a professional linguistic audit of all 16 languages.
- Agent/plugin/runner package names and technical IDs remain compatible. Onboarding commands explicitly select the fork's server; upstream package provenance/default-server differences are documented. No production domain, fork release artifact, Railway template, support mailbox or private reporting service is invented.

## Maintainability and architecture pass

- The source checkout owns executable deployment code; the old release-image selection branches were removed rather than retained behind a second default mode. `.env` is read as data, not evaluated. One local image is built for both processes.
- Existing ownership of auth, token validation, access checks, queues, archives and HTTP payload keys is preserved. Non-email server edits change human/agent copy and maintained source links only; existing tool names, client IDs, User-Agent values (apart from the dedicated release-check identity), calendar PRODID and export filenames remain stable.
- One canonical licensed SVG and generator replace competing marks. No image/font dependency, new runtime layer, service, analyzer suppression or policy threshold was added. The obsolete unused upstream App Store link was removed.
- Source files/overlays, update consumers, release schema/migration/read paths, generated assets and representative public UI consumers were reviewed together. All catalog changes received mechanical diff/key/interpolation review; prose-only docs and generated binaries were reviewed by their resulting content/decoding rather than line-by-line binary diff.
- Prior shell/pages/tasks/reskin ledgers and `.audits/fallow.md` were read. Existing UI layout/permissions/state fixes are not changed by this patch; only display consumers overlap. The parent owns reconciliation with the later layout/auth/email commits.

## Validation

- `pnpm typecheck` — passed across the workspace.
- `pnpm build` — passed; final web build 15.19s. Existing third-party annotation and large-chunk warnings remain.
- `pnpm --filter @tracker/web test` — 246 passed.
- Focused release-check/server+web unit batch — 12 passed, including rejection of upstream and foreign release URLs, quiet failures and request limits.
- `server/test/instance.test.ts` — 37 passed on its own temporary Postgres database, including migration 532 with a simulated cached upstream release, database URL rejection, owner isolation and source-build notes without an assumed fork release. Database dropped by the suite.
- Isolated migrated database suite (GitHub, discovery, webhooks, Slack, calendar feed, remote MCP, MCP parity, personal export and push) — 175 passed. Database `tracker_rr_brand_20261229` was created only for this run and dropped afterward.
- `pnpm test:install` — 10 passed. These execute the real shell scripts against isolated files and fake external processes: setup secrets preservation, inherited-version source builds, trial separation, dry run, build failure, commit mismatch, worker image mismatch, dirty/downgrade/version refusal, custom override refusal and Traefik retention. No daemon, real `.env` or network is touched.
- Desktop policy tests — 3 passed. Shell and Node syntax checks passed. Scoped Biome — 490 TS/TSX/JS files passed. `git diff --check` passed.
- `pnpm icons` with an existing Chromium executable and desktop `npm run icons` — passed. All 43 public PNGs decoded with expected dimensions and zero old blue pixels. SVG/React derivatives each contain exactly the official source path. PNG sizes are 64, 180, 192, 512, 1024; splash PNGs are 240. ICO was decoded and visually inspected; ICNS was unpacked and its 1024px resource checked.
- Built auth pages rendered in light and dark with the OS scheme deliberately opposite to the saved app theme. Titles/copy are Recipe Room, official bubble is present, and measured strokes are `rgb(48,45,40)` / `rgb(232,221,201)`. Both screenshots and icon tiles were inspected.
- Compose YAML was parsed locally; all app/worker source image/build definitions match. Workflow and issue-form YAML parsed. CI now also exercises production compose config and actual trial-container source/image equality. Those CI Docker checks are configured, not executed in this checkout.

Local evidence (temporary, not shipped): `/tmp/recipe-room-{build,typecheck,web-tests,install-test,instance-test,scoped-server,biome}.log`, `/tmp/recipe-room-review-preflight.log`, and `/tmp/recipe-room-brand-evidence/` (auth/tiles/decoded desktop images, asset validation and measured auth JSON).

## Static analysis

Fallow 4.1.0 was reused from the existing npm cache; no installation, configuration, threshold, baseline or suppression change. Full, production dead-code, duplication and health reports are `/tmp/recipe-room-fallow-{full,production,duplication,health}.json`, with stderr separate.

- Full inventory: 4,426 findings. The CLI's default error-severity gate fails with 723 records.
- Production dead-code: 1,008 findings; its default gate fails with 789 records. This excludes test/development paths and is not a comparison against the full inventory.
- Duplication: 433 groups, 15,265 lines, 4.63%; command exits 0.
- Health: 666 cognitive, 400 cyclomatic and 2,007 static-estimated CRAP candidates; command exits 0. This is not measured runtime coverage.
- Full and production exit 1 with findings; no tool failure is represented as a pass. The repo has no adopted Fallow gate. Existing unused/public-entry/duplicate-export/complexity and unresolved-import inventory remains advisory debt; no repo-wide cleanliness claim is made.

## Challenger pass and remaining limits

The weakest paths were exercised directly: an inherited upstream version, an unhealthy/mismatched revision despite matching version, a different worker image, a failed build, a non-descendant commit, unknown compose overrides, a cached upstream database URL, and an app theme opposite to the OS.

Docker is not installed in this environment. There was no live Docker image build or compose start, no remote CI run, no signed desktop packaging, Windows runtime, notarization, production deploy, account provisioning or email delivery. Representative auth/assets were rendered; every public page, language and physical device was not visually audited. Functional auth and email changes must be integrated and rechecked by the parent.

Remaining real setup: production domain/HTTPS URL, Resend sender verification/key, private R2 bucket/credentials, Google OAuth keys/callback, operator backups, desktop configured HTTPS URL, signing/notarization identities and any future update/download service. Desktop identity is intentionally `co.cowen.reciperoom`; signing and auto-update remain unconfigured.
