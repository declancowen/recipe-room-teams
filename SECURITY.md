# Recipe Room security

This fork's private security-reporting contact and GitHub private vulnerability
reporting have not been configured or verified. The deployment owner must choose
a private reporting route before operating a public service. No response-time
or managed-service support commitment is made by this fork.

For a vulnerability in the original upstream code, the upstream project lists
[GitHub private reports](https://github.com/usetuff/tuff/security/advisories/new)
and hello@usetuff.com. Those are Tuff's contacts, not Recipe Room support.

## Keeping this fork current

Use this fork's source on `main`, including its compose files and scripts:

```bash
git fetch origin
git merge --ff-only origin/main
scripts/update.sh --dry-run
scripts/update.sh --yes
```

The updater builds app and worker from the same checkout and verifies their
running source revision. It does not install upstream releases. Keep an
off-machine backup; the app's pre-migration dump remains on the server.
Migrations move forward, so recovery may require restoring the backup before
reusing the prior source image. See [self-hosting](docs/self-hosting.md).

The inherited changelog records upstream history. No fork release, signed
desktop artifact, update service or supported-version SLA is implied by it.
