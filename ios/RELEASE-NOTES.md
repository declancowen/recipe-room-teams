# Release decisions

The first App Store Connect record is to be named **Recipe Room Teams**. The
name under the installed icon is **Recipe Room** (`CFBundleDisplayName`). The
confirmed bundle identifier is **teams.reciperoom.mobile**, set in
`Config/Base.xcconfig`; retain it after the first upload.

A separate product already owns `io.reciperoom.mobile`. This app must never use
that identifier, its app groups or its associated domains. No app groups or
associated domains are configured in this first pass.

The owner holds the App Store Connect API key. The upload lane, distribution
signing, provisioning, TestFlight registration and uploads are deferred. Nothing
in this branch registers, archives for distribution, signs for distribution,
contacts App Store Connect or uploads a build. Release `SERVER_URL` intentionally
requires an explicit value before a release build can connect.

The privacy manifest describes account identifiers, device identifiers and
user content used for the existing collaboration service. Review it with the
actual release and App Store privacy answers before distribution. It is not
an App Store approval or a completed release privacy review.

The first marketing version is **0.0.1**, build **1**. Both live only in
`Config/Base.xcconfig`; the Info.plist substitutes those settings. Increment
the build number for subsequent TestFlight builds.
