# Auth follow-up review — 2026-12-29

Target: follow-up only against `2c8f0e7332a9cef96ae9342179250f13b379808b` on the same isolated branch. Parent owns integration with branding/email/layout/deployment. No root checkout, external handler registration, provider credentials or deployment is changed.

## Independent findings and escape mechanism

The independent review found two live issues after the earlier local review:

- P1: the invitation was present in Join → `/signin?invite=…` and in the post-login landing, but absent from the native start contract. On a closed instance the provider saw ordinary sign-up; on an open instance that lost acquisition context could create an unwanted owner workspace. The previous native proof started at a direct sign-in and did not prove the invitation boundary.
- P2: the Account proof's cancellation reached native attempts only. Its preceding shared refresh had no attempt to cancel, so a late refresh could start a browser after the modal closed. The previous cancellation proof began after a native attempt existed and did not mount the caller through its preflight.

The earlier no-code-blocker conclusion did not cover these variants. This is a contract-transfer and lifecycle-proof omission: context must survive every boundary into the authoritative acquisition operation, and cancellation must cover the earliest asynchronous precondition through every later side effect/result sink. Successful terminal exchange, parser tests and types alone were insufficient proof.

## Fixes and owning boundaries

- `beginDesktopLink` takes the caller's AbortSignal, checks it before and after the shared renewal, and refuses to continue if the account/workspace changed. The shared one-use-token renewal itself remains intact; only the cancelled operation's later native side effect is suppressed.
- The mounted proof owns an AbortController/generation from its first press. Close/unmount abort it, and every awaited path checks whether that operation is still active before native progress, browser navigation, success/removal callbacks or error/state updates. Duplicate presses share the existing operation guard. The sibling browser-link and removal-result paths receive the same lifecycle check.
- Optional invitation context now travels through SignIn → typed bridge → preload → main IPC → native start → fixed provider query. Native start validates the token's shape/length; malformed values are refused instead of silently becoming ordinary sign-up. The provider URL remains fixed to the configured origin/provider; no target URL, new permission or callback route is introduced. Linking explicitly passes no invitation.
- The backend still seals and processes its existing `invite` value with `joinByProvider`. New accounts join the invited workspace; existing accounts sign in and retain the explicit Join press. No backend authorization or identity migration changes.

## Stronger proof

- A mounted built-app Account test holds the actual API refresh, closes the proof, releases renewal and asserts there was no native link start. A fresh dialog then starts normally; a successful native reply arriving after close cannot trigger the parent reload/success path.
- A mounted invitation test begins on Join, follows the sign-in route and asserts the native bridge receives the original token.
- The actual native class + Google mock + closed PostgreSQL instance test checks the signed invitation state, callback and native exchange for new and existing accounts, verifies target membership/explicit Join semantics, and asserts no owner workspace was created. Unknown/expired invitations create no account; malformed tokens never open the provider; an uninvited control is actually refused as closed.
- Native runtime smoke passes invitation context through the real preload/main IPC into the provider start URL. OS registration remains intercepted. API/native unit regressions cover cancellation and token validation.
- Both original defects are tested with their old behavior temporarily restored: the missing-invite path fails on the closed-instance provider return, and the uncancelled preflight fails the mounted no-late-start assertion. Sources are restored before final validation.

The review is limited to this follow-up and affected auth interactions. Real credentials, delivery, installed/signed OS association and Windows acceptance remain the previously recorded release limits. Final commands/results and namespace cleanup are appended to `.audits/auth-flows.md`.

Reviewed staged snapshot: HEAD `2c8f0e7332a9cef96ae9342179250f13b379808b`; staged code diff SHA-256 excluding ledgers `857ec24b601f5e708c07c2e577c37165912d8e629316c9688c4d3809c0ab475e`. Final related server suites 58/58, API/session 27/27, desktop 12/12, rendered browser 6/6 and native runtime smoke pass. Typechecks, production build, scoped Biome, native syntax and staged whitespace checks pass. No remaining blocker was found in either requested follow-up path; prior release limits remain explicit. The isolated database and private temporary environment copies were removed, with the receipt in the follow-up artifact namespace.
