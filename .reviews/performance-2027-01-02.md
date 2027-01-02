# Task loading, scrolling and draft task cards

## Observations

- Production app, worker and database were healthy during the investigation. No database lock waits were observed. One indexed task/body lookup took 0.103 ms in PostgreSQL; this is not a measurement of the entire HTTP endpoint or a guarantee about the user's connection.
- A source-build Chromium reproduction with 1,000 task rows stalled while hovering and scrolling, even against a local server. Scroll-induced pointer entry updated the list cursor and prefetched task details for rows passing under a stationary pointer. Cursor changes also rerendered every row and its pickers.
- Native answer reads decoded unchanged cached JSON repeatedly on the main actor. Opening a known task waited for its detail request before navigating, and the destination requested it again.
- The native rich reader did not implement tables, including the ordinary metadata table in the reported task. Its web fallback did not indicate a connectivity problem.
- Task references had sent-message cards but no draft cards or persisted preview preference in the composer.

## Changes

- Memoize task rows and the walkable row index. Cursor changes update the affected rows, while current callbacks remain available to row controls. Ignore incidental pointer entry during scrolling; explicit presses retain detail prefetch.
- Reuse typed native answer values until their underlying data changes. Preserve optimistic-overlay, refusal, account-reset and live-update behavior.
- Navigate immediately from a known task row, leaving one detail read to the destination. Load the next task page when the footer becomes visible, with the manual action retained.
- Render native tables with horizontal overflow and callouts as quotations. Unknown future rich blocks retain their explicit web fallback.
- Show task cards before sending in the web/desktop chat composer. Hide/show changes a task-reference attribute, so hiding survives sending and editing while the inline link remains.
- Advance the desktop package to 0.0.2; the published 0.0.1 tag remains unchanged.

## Verification before publication

- 275 web unit tests, 36 desktop unit tests, web typecheck and Biome passed.
- Two new real-server browser tests passed: 1,000-row scrolling with the keyboard cursor settled once on the row under the pointer (at most one settled-row detail read), and draft task-card hide/show/send with the hidden attribute verified in the successful POST and rendered message.
- Two existing slow-response list/detail editing browser tests passed after row memoization.
- In the development Chromium probe, the initial hover long task fell from approximately 353 ms to 108–115 ms; the corrected wheel-scroll probe had no task over 50 ms and moved the scroll container by 800 px. These are development browser measurements, not signed Electron binary timings.
- All 78 native Swift tests passed, including repeated 1,000-row cached reads during a pending edit, immediate navigation with exactly one destination detail request, native rich-table mapping, both paging/refresh race orders, existing cache invalidation and write-conflict cases.
- Generated native assets match their source.

Native chat sending remains a separate existing implementation gap; the composer change above applies to desktop and PWA. No Electron window was opened on the user's Mac during this investigation.

Claude Opus 5.6 reviewed the implementation. Its four findings were addressed: settle the keyboard cursor after wheel scrolling, reject stale pages and wait for active reads before paging, retain the explicit fallback for complex/merged tables and separate callout paragraphs, and cache optimistic answer projections with invalidation when edits change. Reopening the current native address now preserves the loaded screen. Source assets and all five generator/compatibility script checks pass; the initial simulator build passed.

Publication and final review receipts will be added after the release checks complete.
