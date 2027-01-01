# Part 3: iPhone and iPad notifications

Build after task writing and chat. Signing, Apple capabilities, profiles, keys,
version/build settings and TestFlight tooling remain owned by the release parent.
Never commit a push key. Any necessary server change is a separate manual server
release; this implementation branch does not deploy it.

## Existing contract to reuse

The starting server already contains APNs support: `server/src/apns.ts`, Apple
registration bodies in `server/src/http/push.ts`, environment configuration and
the Apple delivery branch beside web push in `server/src/push.ts`. It sends the
same policy-filtered notification through the appropriate provider, including
the unread badge. The APNs payload excludes event join secrets and is size-fit.
Audit the existing migrations and tests before proposing another migration or
another sender. Add only a demonstrated gap; do not duplicate this pipeline.

## App responsibilities

- Ask for permission after a useful action such as the first successful message,
  or when the person explicitly enables notifications; never at sign-in/launch.
- Obtain the APNs token through the iOS application delegate seam. Register it
  with the existing bearer API for the current account/workspace and stable
  device identity. Sandbox registration is for the local test deployment only;
  TestFlight uses production APNs. Never register a debug token on the live API.
- Reconcile registration after token changes, launch, permission changes and
  workspace entry. Keep registrations scoped to the authenticated workspace.
- Interpret the payload's address through `Address`; enter the right workspace
  before opening a task, conversation or anchored message. Unknown/public links
  keep the existing Safari handoff. Do not trust payload text as entity data.
- Apply server unread counts to the badge; refresh counts on foreground/read
  events and notification opens. Reuse the server's badge definition.
- Unregister this device before sign-out, then clear local token/registration
  state. Refusal/unreachable behavior must not let a previous account's routing
  or registration appear in a new account.

## Server audit and proof

Preserve `docs/specs/notifications.md`: recipient rights, quiet hours, reasons,
deduplication and lock-screen-safe text. Send no private comment/message body,
event join link or renewal token through APNs. Read configuration only from the
environment. Verify existing per-device invalid-token cleanup and badge delivery.

Unit tests cover token/permission lifecycle, account/workspace isolation, routes,
badges, unregister-before-logout and failure variants. Isolated-server tests use
a fake Apple transport and no production key. Real APNs delivery, closed-app
opens and badges require one iPhone and one iPad TestFlight walk after the parent
configures Apple and authorizes the separate manual server release. Neither a
simulator injection nor a mocked Apple response is real push-delivery proof.
