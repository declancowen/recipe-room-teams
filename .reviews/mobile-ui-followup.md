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
