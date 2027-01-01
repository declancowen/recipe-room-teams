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
