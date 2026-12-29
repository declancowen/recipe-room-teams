# Review: authentication and independent native return

Target: complete auth-task diff against `33986f57`, including new files. Risk: high (identity/session/native boundary). Reviewed in one thread, with separate correctness/security and maintainability passes; no review delegation was used.

The source graph traced server auth flows/definers, access/setup/invites/address/password/ways-in/session routes, web API/session storage and sign-in/provider/account consumers, independent Electron policy/main/preload, packaging protocol registration, and their tests. Existing `.reviews` reskin/shell/pages/tasks history was read. This auth ledger supersedes the older native-SSO limitation for this branch; parent owns the shared reskin ledger update.

## Correctness and safety

- State cookies, provider nonce/claims, device/challenge binding, one-use/spent/expired tickets, second factors, originating session and PostgreSQL authorization remain authoritative. No browser request trades an app ticket. Linking uses the existing session/password-or-inbox/TOTP proof and finish endpoint.
- The new `linkDesktop` marker is signed display/routing metadata only, admitted only on an existing app link start. It does not widen who can finish a link. Old clients/flows omit it and retain their prior response.
- Native URLs admit only the fixed scheme/host and one syntactically valid ticket. No credentials, extra query keys, fragments, arbitrary paths/ports or navigation destination are accepted. Active mode/verifier and server ticket authority decide whether a return can install a session.
- Native IPC retains configured-origin/main-frame checks; preload exposes no bridge to subframes or foreign origins. Browser opening and native exchange use the configured origin and fixed endpoint paths. Native HTTP requests do not follow redirects. The verifier remains in main-process memory, never page storage or a callback URL.
- Cancellation, expiry, duplicates, stale/in-flight responses, session changes and wrong callback mode have regression coverage. Actual Electron `open-url` and `second-instance` handler dispatch was tested on macOS with an intercepted registration call, not represented as installed OS or Windows acceptance.
- Cross-tab refresh/ending now includes account identity. A late renewal cannot swap an account in the same workspace; signing out clears matching tabs and preserves another account/workspace's stored session. The old account-blind matching rule was reproduced failing both regressions.
- Google/Apple token endpoint timeouts, redirect refusal and malformed-response handling preserve normal error routes. Login UI distinguishes throttling/outage from wrong credentials without revealing account existence.
- TOTP change is display-only new provisioning metadata. No cryptographic primitive, factor validation, existing secret or persisted identity contract was changed.

## Maintainability and branch interaction

- The existing modular monolith remains intact. The native attempt owner lives in one Electron-local module, with fixed IPC vocabulary; web bridge types live at the API edge. Provider return rendering is outside the already large shared Access component. No new dependency, auth service, migration, generic network IPC or parallel identity store was added.
- Account/native exchange branches were flattened and session-shape validation stays at the native response boundary. The display-code helper is private; server/native compatibility is checked by the existing independent server verifier, not a test-only production export.
- The cumulative auth diff preserves cream/charcoal theme tokens, existing shell controls/animation, stored bridge keys and deployment configuration ownership. Shared-file integration points are Access/App/WaysIn/signIn, desktop package protocol registration and README. Separate email template changes are not overwritten.
- Fallow's new native class-member candidates arise from IPC/event acquisition, which the real runtime smoke exercises. They are documented rather than suppressed or deleted. Existing complexity remains advisory; no new dead-code/duplication gate or threshold was invented.

## Verification and residuals

See [.audits/auth-flows.md](../.audits/auth-flows.md) for the complete flow matrix, commands, 345 server checks, 26 web session checks, 11 desktop tests, four rendered browser checks, native runtime smoke, isolation and cleanup. Typechecks, build, scoped Biome and whitespace checks pass. Fallow full/default errors are advisory existing debt and are reported separately in [.audits/auth-fallow.md](../.audits/auth-fallow.md).

No unresolved code blocker was found in the intended auth diff. Real Google/optional provider credentials, verified mail delivery, fresh production setup, signed/installed protocol registration and Windows-native execution remain explicit deployment acceptance. Provider cancellation/error pages leave the app waiting until the user cancels/retries or the ten-minute attempt expires; they cannot install a session. A cold app cannot redeem an old return without its verifier. New independent-desktop prompts are English. These limits are not represented as live verification.

Final interaction re-check: native MFA/code submission now has an attempt-scoped in-flight guard. The rendered browser test submits the recovery-code form twice while the first exchange is pending; the successful result is retained. Cancellation resets the guard without letting an older response clear a newer attempt.

Reviewed staged snapshot: HEAD `33986f577e3f75d00060a0b56a6baf6ceebe5fe9`; SHA-256 of staged code diff excluding audit/review ledgers `8ea6161c273e1535ed82e9c7f6e7f1edc223bca9e14e7c84e60422a9b7d8b654`. Staged inventory and whitespace checks pass. This is the auth task's local commit candidate, with no push/deployment authorization exercised.
