# Release decisions

The first App Store Connect record is to be named **Recipe Room Teams**. The
name under the installed icon is **Recipe Room** (`CFBundleDisplayName`). The
confirmed bundle identifier is **teams.reciperoom.mobile**, set in
`Config/Base.xcconfig`; retain it after the first upload.

A separate product already owns `io.reciperoom.mobile`. This app must never use
that identifier, its app groups or its associated domains. No app groups or
associated domains are configured in this first pass.

App Store Connect registration and the internal Team group are configured.
The group receives every valid build automatically. Changes to `ios/` on main
run `.github/workflows/ios-release.yml`: Swift tests, temporary signing setup,
archive and upload, then signing-material cleanup. The `ios-release` environment
is restricted to main and has no manual reviewer gate.

The environment supplies `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`,
`IOS_DIST_P12`, `IOS_DIST_P12_PASSWORD` and `IOS_PROFILE`, with `TEAM_ID` and
`PROFILE_NAME` as variables. Keep credentials out of the repository. The workflow
sets `RECIPE_ROOM_SERVER_URL` to `https://teams.reciperoom.io`; Release builds
continue to require an explicit server value.

The privacy manifest describes account identifiers, device identifiers and
user content used for the existing collaboration service. Review it with the
actual release and App Store privacy answers before distribution. It is not
an App Store approval or a completed release privacy review.

The marketing version is **0.0.1** in `Config/Base.xcconfig`. Local builds use
the default build number there. `scripts/testflight.sh` assigns each upload a
UTC timestamp build number and records the source commit in its receipt.
TestFlight upload and processing do not constitute public App Store submission.
