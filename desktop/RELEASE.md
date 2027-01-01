# Recipe Room desktop release

The canonical public repository is `declancowen/recipe-room-teams`. Desktop tags
start at `desktop-v0.0.1`, then `desktop-v0.0.2`; they must exactly match desktop/package.json. The app name,
identifier `co.cowen.reciperoom` and data root stay stable. The expected signing
team is public `Y4RT2Q3K9R`. Never put local identity fingerprints, API keys or
home-folder paths in this repository.

The owner configures the five protected `desktop-release` environment secrets
listed in [README.md](README.md#desktop-release-workflow-and-exact-secrets).
Notarization uses `APPLE_API_KEY` (a temporary 0600 `.p8` path),
`APPLE_API_KEY_ID` and `APPLE_API_ISSUER`, as documented for Electron Builder 26
and verified against the pinned 26.18.0 implementation. No Apple-ID password is
used. The same API key may be managed by the owner for the later TestFlight lane;
this change adds no iOS pipeline.

Before running a release workflow, the owner explicitly builds a signed app
locally using the ignored SHA-1 selection and key settings described in the
README. The local command uses the existing keychain certificate; it neither
exports nor creates credentials and never publishes. Its custom app-signing hook
preserves the fingerprint when several valid certificates share a common name.
Use `--check` for read-only preflight and `--arm64` for the first local build.
Both local and CI verification use `scripts/verify-mac.sh`; CI requires both
architectures. The temporary API-key copy is deleted on every normal failure or
cancellation path. The owner controls the original key outside the repository.

The first updater-enabled signed app must be installed by hand. Before publishing:

1. Verify sign-in, provider/MFA/link/cancel flows, protected file/PDF viewing,
   notifications/click routing, Dock count, app links, tabs and offline reading
   against an isolated local server and profile. Use the packaged-resource
   launcher in the README; direct production configuration stays guarded.
2. Install a signed local build in an owner-controlled test location/profile,
   then exercise a newer signed build. Confirm Later never arms an ordinary quit,
   restart is explicit, and text/drafts remain recoverable.
3. Check tampered checksums, wrong signing identity, downgrade and failure paths
   on arm64 and x64. Unit mocks are not proof of native signer rejection.
4. Run the tagged desktop workflow only after review. It builds, signs,
   notarizes/staples, verifies apps/DMGs/ZIPs and final metadata, uploads to a
   draft, then publishes after every check passes. It refuses unsigned or
   already-published replacement releases. It does not deploy the web app.

Until these owner-authorized signed checks are actually run, they remain
unproven. This implementation's unsigned package and tests do not claim them.
