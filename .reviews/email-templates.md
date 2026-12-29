# Review: transactional email, its words, and the server's error messages

## Project context

- Repository: `tuff`, remote `https://github.com/declancowen/tuff.git`, branch `t3/restyle-and-review-production-email`.
- Base: `33986f57`. Reviewed 2026-12-29. No push, no pull request, no deploy.
- Stack: pnpm monorepo, TypeScript, Hono server, `node:test`, Biome, Postgres with row security.
- Intent: every email in the app's warm neutral look, named Recipe Room, with the same words, links, languages and delivery as before; and the server's own error messages under the same name.

## Scope

- Renderers: `server/src/mail.ts` (`frame`, `letter`, `note`), `server/src/digest.ts` (`digestLetter`), and the page a digest's "Stop these emails" link opens (`digestPage` in `server/src/http/routes.ts`).
- Words: `server/src/sent/*.ts` (16 languages), `server/src/words.ts` (French and Portuguese errors), `server/src/errors/*.ts` (the other 13), and the English messages those tables are keyed by, in the 11 files that send them. A few errors that have no translation were renamed with them (`env.ts`, `tryLocalhost.ts`, `importing.ts`, `importKit.ts`).
- One argument in `server/src/auth/address.ts`, so a six-digit code can be set apart. No auth flow, token, permission or route changed.
- `docs/self-hosting.md`: setting up Resend from nothing.
- Tests and the letters' snapshot; one sentence in `e2e/workspace-move.spec.ts`.

## Every email the product sends

All go through `send()` in `mail.ts`, in the reader's own language, as HTML and as plain text. "Letter" is the panel with one button; "note" is deliberately bare.

| Email | Sent when | From | Shape |
|---|---|---|---|
| Confirm your email, choose a password | Sign-up | `http/access.ts` | Letter |
| You already have an account | Sign-up with an address in use | `http/access.ts` | Letter |
| Set a new password | "Forgot your password?" | `http/access.ts` | Letter |
| Your password was reset, or first set | A reset link is used | `http/access.ts` | Letter |
| Your password was changed | Changed in Account | `http/password.ts` | Letter |
| Six-digit code | Deleting an account or handing over a workspace; ways in; two-factor on; two-factor off; changing email; export | `auth/address.ts` | Letter, code set apart |
| Two-factor is on | Turned on | `auth/address.ts` | Letter |
| A way in was added or removed | Google, GitHub and the like linked or unlinked | `auth/address.ts` | Letter |
| New sign-in | A device not seen before | `newSignIn.ts` | Letter |
| Confirm your new email | Email change, to the new address | `auth/address.ts` | Letter |
| Approve a new email | Email change, to the old address | `auth/address.ts` | Letter |
| Someone tried to use this email | Email change to an address in use | `auth/address.ts` | Letter |
| Your email was changed | Change done, to the old address | `auth/address.ts` | Letter |
| This email now signs in | Change done, to the new address | `auth/address.ts` | Letter |
| Invitation, plain or in a workspace's own name | Somebody is invited | `http/invites.ts` | Note |
| Daily digest, plain or in a workspace's own name | Once a day, for what is unread | `digest.ts` (worker) | List |
| Your export is ready | A workspace export finishes | `workspaceExport.ts` (worker) | Letter |
| Calendar link made | Made in Account | `calendarNotice.ts` | Letter |
| Calendar link stopped | Unread for 90 days, or signed out everywhere | `calendarNotice.ts` | Letter |
| Workspace handed over | To the giver and to the new owner | `http/ownership.ts` | Letter |
| Workspace deleted | To the owner and to everybody in it | `http/ownership.ts` | Letter |
| Confirm your request | A public feedback page | `http/feedback.ts` | Letter |
| Test email | First setup, and Server settings | `http/setup.ts`, `http/instance.ts` | Letter |

Not emails of their own: assigned tasks, comments, mentions, chat, announcements and reminders. They are shown in the app and pushed, and reach email only in the daily digest. None was added.

## Resend, as the code uses it

- Chosen when `RESEND_API_KEY` is set and neither Server settings nor `SMTP_URL` names an SMTP server. One `POST https://api.resend.com/emails` per letter: `from`, `to`, `subject`, `text`, `html`, and `headers` / `reply_to` when a letter has them.
- `MAIL_FROM` must be set as well: the app and the worker refuse to start without it.
- Setup steps are in `docs/self-hosting.md`, "Resend, from nothing to a test email".

## Review status

- Turns: 1. Open: 3, none of them a blocker for this change. Resolved: 7. Accepted: 2.
- Risk: medium. Sign-in depends on these letters, and error translations are matched by exact English text.

## Turn 1 — 2026-12-29

### Correctness and security

- **B1-01 — resolved.** `subject` went to Resend as written while SMTP cleaned it to one line. A name with a line break could have made Resend refuse the letter. It now goes through the same `oneLine`; a test reads the whole payload.
- **B1-02 — resolved.** Error translations are looked up by the exact English message. Renaming `words.ts` alone would have silently shown 15 languages in English. All 20 messages were renamed where they are sent and in every table together; `words.test.ts` and `languages.test.ts` hold both sides.
- **B1-03 — resolved.** Two errors told people to open the app "at usetuff.com", which is not this service. The address is gone in all 16 languages. A third entry, "Write to hello@usetuff.com", had no sender anywhere in this edition and was deleted from the 15 tables.
- **B1-04 — resolved.** The name's last sound changes Turkish and Korean endings (`’tan` → `’dan`, `’ı` → `’u`, `가` → `이`, `를` → `을`, `는` → `은`). Corrected wherever the name stands.
- **B1-05 — resolved.** The page behind "Stop these emails" still had the old name and look. It now uses the letters' `frame`, without a picture, since its policy fetches nothing. The question, the button and the POST are the same.
- **S1-06 — checked, no finding.** Every word and address in a letter is escaped by one shared `esc`; a test puts markup in every field a stranger can fill. Links are still built only from `APP_URL` in production. A letter fetches one thing, the app's own icon, at an address that is the same for everybody, so it does not say who opened what.
- **O1-07 — open, medium.** The Resend request has no timeout and no second try, unlike SMTP, which has timeouts. A `429` or an outage loses that letter, and only the log says so. Kept as it was: a queue is a transport change, outside this one.
- **O1-08 — open, low.** With Resend alone, the shape of `MAIL_FROM` is not checked at start, as it is for SMTP. A wrong one shows at the first test email.

### Maintainability

- **O1-09 — resolved.** Three copies of `esc` and two of the page around a letter are now one each. No library, template engine or build step was added.
- **O1-10 — resolved.** The first pass fixed the icon's height, and a client holding pictures back drew a broken box. The height is left unsaid, so only the name remains.
- **F1-11 — accepted.** The invitation stays a bare note with no panel, button or picture. A test holds it to that, because styled ones were filed under Gmail's Promotions.
- **F1-12 — accepted.** Dark colours follow `prefers-color-scheme`, which some clients ignore. Those show the light letter or darken it themselves; every colour is also written on its element, and the letter is whole without its style sheet.
- **O1-13 — open, low.** Server text outside email and errors still says Tuff. See "Left for its owner".

### Validation

- Whole server suite on this code: 2,261 tests, 2,260 pass, 0 fail, 1 skipped (it needs a real S3 bucket). Run in four parts on throwaway databases. After one last line in `digestPage`, the 87 tests that cover it were run again and pass.
- Typecheck passes for server, web and shared-schema. Biome is clean on every file changed here; its one error, a layout nit in `runner/src/runner.js`, was there before.
- The browser suite was not run. One sentence in it was changed to match the renamed message.

- Words: a script undid the rename in all 15 error tables and compared them with the base. 7,347 entries were identical but for the name; the rest are the reworded and Turkish lines listed above, read one by one.
- Pictures: 1,686 renders (37 letters, 16 languages, 320, 375 and 720 px, light and dark). No sideways scrolling, every button at least 44 px tall, no script, and one address asked for: `/icon-512.png`. Lowest contrast 5.07:1 light and 5.73:1 dark; the button is 13.19:1 and 11.46:1.
- The "Stop these emails" page was rendered through its real route at 320, 375 and 720 px, light and dark.
- Fallow 4.1.0: 725 error-severity findings, the same as the recorded inventory. Duplicate groups 434 → 433.
- Previews with made-up data: `/private/tmp/tuff-email-previews/index.html`. Not part of the commit.

### Not checked

- No email was sent, and no Resend account, key or domain was used.
- Nothing was opened in real Gmail, Outlook or Apple Mail. The checks above are Chromium's.
- Translations were changed by rule and read over, not reviewed by native speakers.

### Left for its owner

- `web/public/icon-512.png` is still the old artwork on this base. The branding change has to land with or before this one.
- Text that still says Tuff: the authenticator app's label (`auth/totp.ts`), push titles (`http/push.ts`), the calendar's name (`http/calendarFeed.ts`), Slack previews (`slack.ts`), comments written to GitHub (`githubIssues.ts`), what agents are told (`webhooks.ts`, `mcp/tools.ts`, `mcp/parity.ts`, `mcp/remote.ts`, `http/discovery.ts`, `http/oauth.ts`), the data export (`http/yourdata.ts`), and an import's source label (`importing.ts`).
- Links to the upstream project: API docs (`http/published.ts`) and the update check (`updates.ts`).
- Kept on purpose, because other software reads them: `tuff-export.json`, `User-Agent` values, error codes, and the calendar's `PRODID`.
