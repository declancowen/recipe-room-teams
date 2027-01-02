# Mobile presentation follow-up — 2 January 2027

Scope: the user's mobile task-list/detail screenshots and content-aware phone
sheets. Web target is the phone-sheets delta over d7cac3c6. Native reading
review started at 4357f93e and the integrated task-write review follows below.
No local Electron launch is permitted by the user's instruction.

## Web review

Phone dialogs, staged forms, popovers and run windows use their content height,
bounded by the visual viewport. Shared sizing follows keyboard height and
viewport panning; menu inputs also opt out of the editor's under-keyboard mode.
Resize observers disconnect when panels leave. Desktop window dimensions and
all existing submit, dismissal, permission and draft owners are retained.
Phone task rows wrap long titles onto two lines and use less leading indent;
task details use a smaller gap before their body.

Validation: 272 web tests; TypeScript; Biome on changed files; production web
build; the new content-growth/repeated viewport-resize regression; both
existing add-window phone cases at 390x844 and 390x480. These passed. An extra
run-window regression could not reach its UI assertions: the isolated fixture
returned no runnable claim. It is not counted as passing evidence. Its former
full-screen-height assertion now describes the requested content sizing.

## Native reading review

Built and installed the actual iPhone app using T3's bound iPhone 17 device.
Verified sign-in against the isolated server, My Tasks, task detail, metadata,
and web-derived icons. Checked task detail in both themes. Its tab bar is
hidden and the completion/comment footer remains outside the reading area.
Created one uniquely named local review task with 24 paragraphs through the
existing API, opened it in the app and scrolled to paragraph 24 above the
footer. Deleted only that fixture afterwards. No production data was used.

37 package tests passed before the sign-in merge; generated-asset checks and
5 Node drift/compatibility tests passed. The combined iOS simulator build
passed. Simulator installation required Xcode's normal local signing; an
unsigned build cannot stand in for a Keychain-capable running app.

The task-write integration, actual software-keyboard form walk and final
TestFlight upload are subsequent gates, not established by these reading
screens or by the earlier macOS gallery renders.

## Integrated native follow-up

Integrated bd61da23 with the phone changes and automatic TestFlight workflow.
The actual iPhone walk caught a background-rendering crash when opening New
task: UIColor's dynamic provider inherited the UI package's MainActor isolation.
Both platform color providers now explicitly use Sendable callbacks capturing
the immutable light/dark palettes. The simulator build and all 63 package tests
pass after the fix. The form now opens repeatedly without that crash.

Verified the software keyboard with title/description fields, a short priority
sheet, returning to the form, cancel/reopen with preserved title/body/priority,
and successful native task creation. The platform's accessibility frame briefly
reported a field control under the keyboard although the live screenshot showed
it above; a bound coordinate tap on that visible control opened its picker.
The edit walk then hit the device runner's missing keyboard HID service during
text replacement; device recovery and remaining native edit/comment proof are
recorded below when complete.

After restarting the same T3 device, text replacement worked and a native
description edit reached the isolated server. The sheet stayed open because
an unchanged SwiftUI field callback advanced the draft revision while saving.
DraftInput now ignores equal field values, retaining the distinction between
an absent field and an explicit null. A regression begins a send, flushes the
same text/null values and verifies that acknowledgement clears the input.
The existing real-new-typing retention tests still pass: all 64 package tests
and the signed iOS simulator build pass after this fix.

The runner's missing keyboard HID service recurred after installing that build.
The advised restart had only recovered text entry temporarily; further device
input checks stopped. The final description-sheet dismissal, native comment
submission and native board drag are not claimed as passing. Their model/API
coverage remains in the package tests and isolated-server probe. This is an
internal TestFlight release with those native acceptance gaps recorded.

Web release bff35ab passed its automatic check/server/image/deploy jobs and the
public health endpoint reports that commit. The emitted live CSS includes the
new sheet bounds/lift variables and two-line task title treatment. The next
main push includes the integrated native code and triggers the automatic iOS
workflow; upload/Apple processing must be checked separately from local builds.

## Second review — Claude Opus 5.6, on 656f830f

Source, model tests and macOS drawings only. No device, simulator input, browser
or Electron was used; device input had been stopped before this turn.

| # | Found | Done |
| --- | --- | --- |
| 1 | Sheets guessed their height: a one-line title opened nearly full screen, pickers used `rows × 48 + 116`. | `RoomSheet` is as tall as its form reports (`sheetPart`) and grows with it. The guesses and the `detents` parameter are gone. |
| 2 | One lost connection while creating or commenting held Create or Send back for that project or task for good, even after a restart, and did not always say why. | The form says it may have gone and offers Try again. Nothing is sent again without that press. |
| 3 | A field's answer was kept as a draft once it was only looked at. Reopened later it showed, and could save, a value others had since changed. | Choices are read again on every opening. A title or description is kept only if it was changed, and a changed description keeps its original version. |
| 4 | After a lost connection, Save on a field sent the earlier pick, not the one on screen. | It sends what is chosen now. |
| 5 | After a save the closing sheet went blank, and a late field callback could write the words back as a draft. | The saved words stay until it has closed, and repeating them is not a draft. |
| 6 | Creation used its own colours and no pictures for people, a folder for every project, red for a project without a colour, and `2027-01-04` for a day. | It uses the same mapping as every other screen. |
| 7 | Adding a step left the task for the new step. The web stays. | It stays. A new task still opens. |
| 8 | Groups by priority read `high` in lower case, in order of appearance, and every group but status had the backlog mark. | Named, most pressing first, each with its own mark. |
| 9 | Task rows were taller than the web's, and their marks stood off their group's. | Less padding, marks in line, names two lines at most on a phone (all of it at accessibility sizes). Every press is still 44 points. |
| 10 | Phone popovers on the web had no room for the home indicator; only the message sheet had its own. | `Popover` ends with the same `data-sheet-foot` as every dialog, and the message sheet's own is gone. |

`refusedCompletionPreservesALiveTitle` lost a race with its own 80 ms sleep once
the suite grew. It now waits for the request and answers when told to.

Checked: all 71 Swift tests, and the whole suite 12 more times after that race
was fixed; the four new editing tests fail on the old editing model; the
unsigned iOS simulator build (Apple silicon only); macOS Gallery drawings of My
Tasks, a task and a task list in both themes at phone and iPad widths, My Tasks
at large type, and every sheet; 272 web tests, TypeScript, the production web
build, and Biome on both changed web files.

Not checked:

- Nothing here ran on a device or simulator. Still to be seen there: a sheet
  changing height while typing, its lift over the keyboard, its first height as
  it opens, and a reply opening with the keyboard up. The earlier gaps stand:
  description-sheet dismissal, native comment submission and board drag.
- The web popover's foot was not seen on a phone with a home indicator, and the
  end-to-end suite was not run.
- `sync.mjs --check`, and the one script test of five that needs it to finish,
  stop here for want of Playwright's Chromium. The protocol and word files pass
  before that point, and nothing that feeds the rest was changed.

Left as they are: a task due today is not coloured as due natively, which a test
asks for and the web does otherwise; and sign-in's show-password mark is Apple's
own, since the web has no such drawing and sign-in was to be left alone.

### Integration check

Merged ca6eb8ef into main. With CHROMIUM_PATH pointing at the already installed
Chromium 1248, the generated-file check and all five drift/compatibility tests
pass. All 71 Swift tests and Xcode's signed arm64 simulator build pass on the
integrated source. These close the missing generator/build checks above; the
recorded device acceptance gaps remain open.

Both attempts of automatic TestFlight run 53211023350 ended before any step:
GitHub reported that no hosted runner acquired the job. The workflow uses the
documented xcode-27 label; macos-26 has no iOS 27 SDK and is not a compatible
substitute. Existing valid local Apple Distribution signing material remains
available for the release script. Archive compilation now uses one Xcode job,
matching the local machine's serialized build limit. No Electron was launched.

## Third review — Claude Opus 5.6, sheets and titles, on ec13f8d2

### Published integration

Merged without iOS source changes as caa8f69a and uploaded signed TestFlight
build 202701020933 from main. Apple reports VALID and IN_BETA_TESTING for the
existing internal team. After the final iPad change, the parent also installed
the signed simulator build through T3 Device and visually confirmed My Tasks
and its subtitle beside notification/create actions on iPhone 17. Its offline
banner came from the stopped QA server. This closes the last-change phone
title spot check only; it does not replace the wider acceptance gaps below.
Both simulators were shut down. Full distribution evidence is in
release-2027-01-02.md.

Two corrections, on the web and natively: a phone's sheets run from edge to edge
of the screen, and a page's name stands in the row of its actions. Seen on an
iPhone 17 and a 13-inch iPad simulator (iOS 27.3), signed in to the isolated
server, and in a browser at 390, 820 and 1280 wide.

| # | Found | Done |
| --- | --- | --- |
| 1 | iOS keeps every sheet that is not full height 8 points in from the edges. | A phone's sheet is a full-height one that draws only at its foot, as wide as the screen and as tall as its form. A picker over a form is a cover. |
| 2 | Large titles took a row below the buttons; a long name folded the actions away. | Name and line beside the actions, ending in an ellipsis. |
| 3 | An iPad had no name on a tab's page, and in portrait a project's stood in a second row under the tabs, with the plus folded behind three dots. "Projects" was there twice. | The app draws the name at the start of the row. Projects and rooms are in the sidebar only. |
| 4 | An iPad's pickers ended with 64 empty points on its side, and the month with more. | They end where their form does on its side; upright 20 points are still added by the system. The month keeps its own width. |
| 5 | Chat offered "latest" while the newest message was in sight; Diagnostics was blank when it had nothing. | Shown only when it is out of sight; it says so. |
| 6 | On the web an open document or announcement had two heads on a phone, and a person's page two ways back. | One of each. |
| 7 | On the web a comment's name and time broke into columns on a phone, and "Seen by" ran off the edge. | Whole words wrap; it ends in an ellipsis. |

Seen on the iPhone: My Tasks, Projects, Chat, More, a project, a task and a room;
New task, a sub-task, a description and the status, people and day pickers, with
the keys up and down, and each way of closing them. On the iPad, both ways up: My
Tasks, a project, a task beside its list, New task and the status and day
pickers; a room on its side and Search upright.

Checked: all 73 Swift tests, the generated-file check and its five script tests,
and the signed arm64 simulator build. On the web, 272 tests, TypeScript and Biome;
every sheet tried measured 0 to 390 on a 390-wide phone; 20 phone pages with
nothing wider than the screen; ten pages at 1280 by 900 with every element where
it was before. The phone and tablet end-to-end specs were run, and what still
failed failed the same way on ec13f8d2: agents, runs and webhooks that the
isolated server does not have, and a few checks written for an older layout.

Not checked, or left:

- Upright, an iPad's project page still folds sort, filter and the plus behind
  three dots, since the tabs share that row. All are there with the sidebar open
  or the iPad on its side.
- The iPhone was not looked at again after the last change, which was made for the
  iPad and moved the code that fills the bar on both.
- On the iPhone: Search, notifications, files, announcements, a document, a long
  project name, dark mode, large type and landscape. Long names have a test.
- Only a 13-inch iPad was used: no mini, no 11-inch and no split view.
- On the web: dark mode, six specs that need the database, and a production build.
