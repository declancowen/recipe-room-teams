# Recipe Room web releases

**The owner only approves the first deployment.** When the release engineer
confirms the build is ready, open [Web CI and production](https://github.com/declancowen/recipe-room-teams/actions/workflows/ci.yml),
select the waiting run on `main`, click **Review deployments**, select
**production** and click **Approve and deploy**. The engineer handles all
setup. No owner-created keys, tokens or passwords are required.

The owner pushes reviewed changes directly to `main` because the **Close pull requests** workflow closes every pull request.

## First release, in order

1. **Finish the current web release.** Confirm the site is healthy and
   keep the current app and worker image for recovery.
2. **The release engineer brings the latest main into this branch.** Review
   the combined changes, run the checks and freeze the installation bundle
   from that revision. Review any migration or production Compose difference
   from the live version separately. It cannot be activated automatically.
3. **The engineer installs the server command and three secrets** using
   the steps below. Actions is already enabled and its default token is
   read-only. Confirm in [Settings → Environments → production](https://github.com/declancowen/recipe-room-teams/settings/environments)
   that only the `main` branch is allowed, the owner is a required reviewer
   and the approval can be granted. Leave the protection in place.
4. **The engineer merges the reviewed pipeline into main.** This workflow
   file itself triggers testing, building and publication. The run then
   waits for approval. Check the SHA, digest and public package visibility
   before asking the owner to approve. No separate manual publish is needed.
5. **The owner approves.** The first automatic deployment runs. The engineer
   monitors the release receipt and HTTPS from another network, checks both
   backups, the app and worker, login and uploads, and records downtime.
   Keep the approval rule for subsequent deployments unless explicitly
   authorised to change it.

## Why the merge cannot deploy before approval

Only the `deploy` job references the three environment secrets or runs SSH.
It has `environment: production`, a repository and main-branch guard and
requires a successful current push image or an explicit `activate` dispatch.
GitHub applies the required review before this job starts or can read these
secrets. The workflow contains no checkout or third-party action in that job.
The build and publication jobs have no deployment identity. Neither a
failed build nor a `publish` dispatch requests deployment. Even after
approval a stale push is skipped before opening SSH. These protections rely
on keeping the production rules and reviewed main workflow intact.

## Release engineer setup

Work from a trusted admin connection. Use the existing SSH route on port
22 and independently verify that hosted runners can use it. Do not open
the firewall or replace the server's host key. Confirm free space for both
images, the encrypted backup service, the latest receipt, off-host recovery
access and a quiet release window. Confirm a clean checkout and matching
full `GIT_SHA` in its mode-0600 environment file. Do not display its contents.
The existing checkout operator must be trusted to administer Docker.

### 1. Prepare the public package and SSH identity

The image at `ghcr.io/declancowen/recipe-room-teams` is public. It contains
the public source build, migrations and dependencies. The build excludes
deployment configuration, uploads and backups. Runtime secrets and data
stay on the server. The [first image audit](../.reviews/council/web-pipeline.md)
checked every layer, including files removed by later layers.

Confirm **Public** under package settings and give this repository **Write**
under **Manage Actions access**. The image job requires public visibility
both before pushing and after pulling the digest back. Anyone may download
the image. Activation still requires the protected approval, the exact
digest and a verified build attestation from this repository's workflow.

On the engineer's trusted workstation, create one new, dedicated SSH key
pair. Run these commands in the same private shell session. Supply `WEB_HOST`
from the private runbook without a port or scheme.

```sh
umask 077
WORK=$(mktemp -d)
ssh-keygen -t ed25519 -N '' -f "$WORK/rr-web-actions" -C rr-web-actions
```

Copy **only the public half** (`rr-web-actions.pub`) to the server through
the existing admin connection. Also transfer the reviewed `scripts/web-deploy`
directory to a separate root-owned staging directory outside the running
checkout. Do not put the private key on the server or in the repository.

### 2. Install the server half

Use the existing Ubuntu host with systemd, a kernel supporting non-swappable
tmpfs, Python 3.11 or newer, Docker Compose v2, Git, OpenSSH, sudo and the
existing backup unit. On Linux amd64 the installer uses curl, sha256sum
and tar to fetch the [official GitHub CLI 2.108.0 archive](https://github.com/cli/cli/releases/tag/v2.108.0).
It checks the pinned SHA-256 before extraction and checks the attestation
verifier flags before installation. For a pin update, compare the release's
Linux amd64 archive with its official checksums file first. Only the root-owned
`/usr/local/lib/recipe-room-web/gh` is used for verification. Removal deletes
that copy. The host CLI and PATH are unchanged. No VPS GitHub login is needed.

As root, set `APP` to the existing absolute app directory, `BUNDLE` to the
reviewed staging directory containing `install.sh`, and `PUBLIC_KEY` to the
absolute path of the transferred public key. Run the single [installer](../scripts/web-deploy/install.sh).

```sh
bash "$BUNDLE/install.sh" install "$APP" "$PUBLIC_KEY"
```

The same command updates a managed installation or rotates its key. It
refuses unmanaged paths, a different checkout and an active release. It
installs the reviewed Python files and inventory outside the app, a locked
`rr-deploy` account with a fixed program as its login shell, a root-owned
restricted public key and one no-argument sudo grant. It checks sshd policy,
validates sudoers, exercises rejected requests through the transient unit
and installs the key last. It changes no shared sshd settings and starts no
app services. If a check fails, correct the reported issue and rerun the
installer. Future changes to the installed files require a separate review
and reinstall before merging their workflow changes.

### 3. Verify SSH restrictions and add the three secrets

From the trusted admin connection, read the server's existing public key
with `cat /etc/ssh/ssh_host_ed25519_key.pub` and its fingerprint with
`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. On the workstation set
`HOST_PUBLIC` to the public key's first two fields, separated by one space.
Check the printed fingerprint independently. Never learn the host key on
first connection from CI.

```bash
printf '%s %s\n' "$WEB_HOST" "$HOST_PUBLIC" > "$WORK/known_hosts"
ssh-keygen -lf "$WORK/known_hosts"
```

After the fingerprint matches, run these negative tests on the workstation
in Bash. An authentication or network error does not count as rejection by
the installed command. The final probe must report forwarding prohibited.

```bash
probe=(ssh -F /dev/null -T -i "$WORK/rr-web-actions" -o IdentitiesOnly=yes
       -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15
       -o UserKnownHostsFile="$WORK/known_hosts")
printf -v pair '%040d sha256:%064d' 0 0
for command in '' id "$pair" "$pair extra"; do
  status=0
  "${probe[@]}" "rr-deploy@$WEB_HOST" "$command" </dev/null || status=$?
  [[ "$status" == 2 ]] || { echo "Stop and inspect the rejected request"; exit 1; }
done
if "${probe[@]}" -W 127.0.0.1:22 "rr-deploy@$WEB_HOST" </dev/null 2>"$WORK/forward"; then
  echo 'Unexpected forwarding access'
  exit 1
fi
grep -qi 'administratively prohibited' "$WORK/forward" || exit 1
```

Using the authorised repository administration session, the engineer
creates exactly three **environment** secrets on **Settings → Environments
→ production → Environment secrets**. The equivalent commands below read
the values from stdin.

```bash
repo=declancowen/recipe-room-teams
printf '%s' "$WEB_HOST" | gh secret set WEB_HOST --env production --repo "$repo"
gh secret set WEB_KNOWN_HOSTS --env production --repo "$repo" < "$WORK/known_hosts"
gh secret set WEB_DEPLOY_KEY --env production --repo "$repo" < "$WORK/rr-web-actions"
gh secret list --env production --repo "$repo"
```

The values are the SSH address, the pinned host line and the dedicated
private key respectively. Verify the names, then remove the workstation
copies after secure handoff. Leave database, application and backup secrets
where they are. No package token or signing key is stored in GitHub secrets.

### 4. How the job credential is used

The image job publishes and signs with its own GitHub identity. After
approval, GitHub gives the deploy job a separate token with only contents,
packages and attestations read permission. The SSH command is exactly the
full 40-character commit, one space and the `sha256:` digest. The job token
travels separately as one line on encrypted stdin. The forced program
joins the two with a NUL separator. The server refuses an invalid pair,
missing or malformed token, over 2,048 token bytes, extra input or a slow
incomplete request before touching the checkout or starting a backup.

The server checks the encrypted backup first, then verifies the signed
digest with GitHub and pulls it. Only these two commands have access to
the temporary Docker login. Only the verifier receives `GH_TOKEN`. The
mode-0700 directory is on a private, non-swappable memory mount under
the release state directory. Cleanup runs on success, error and handled
signals. Systemd also discards the mount when the unit ends.

The job has a 45-minute timeout. The initial backup allows ten minutes,
the verifier 90 seconds and the pull five minutes. Approval waiting precedes
job start. [The job token expires when the job ends or reaches GitHub's limit](https://docs.github.com/en/actions/concepts/security/github_token).
An expired credential or inaccessible package fails before activation.
The checkout change, restart, checks and automatic rollback use local
images and need no registry credentials.

## Disable or undo

Block new approvals and let any active unit finish. As root on the VPS run
`bash "$BUNDLE/install.sh" remove`. This revokes the key, removes the
dedicated sudo rule, user, group and installed files, and leaves the live
app and private receipts alone. In the engineer's workstation session run

```bash
for name in WEB_DEPLOY_KEY WEB_KNOWN_HOSTS WEB_HOST; do
  gh secret delete "$name" --env production --repo declancowen/recipe-room-teams
done
```

Remove the staged bundle and transferred public key after verification.
To retire the installation permanently, archive the private receipts
securely, then remove the retained management marker and empty release
state directory. Keep the production environment and branch rules. An
installation removal does not change the running release. Use the rollback
procedure below to change versions while the installation is active.

After a successful first deployment, the engineer can apply the reviewed
`docs/README-deployment.patch` in the private runbook directory. Save a
private copy first, set `PATCH` to the absolute patch path and run
`patch --dry-run -p1 < "$PATCH"` before `patch -p1 < "$PATCH"`.

## Release and recovery

The inherited CI workflow tests relevant pushes to main only. Parallel server
and source jobs run the migrations, isolated community tests, type checks,
generated-schema check, permission tests, web, plugin, runner, installer and
deployment tests. The trial builds one image for app and worker and starts both.
A read-only container as `node` reads all web and migration bytes. Its hashes
must match the build stage and the independent runner build before publication.
GitHub attests the tested digest. A unique tag retains the image.
The engineer should keep previous versions and monitor
package, VPS and encrypted backup storage.

There are two main-head checks, before joining the deployment queue and after
waiting for approval. A newer push, even to docs, can supersede an unfinished
web build. Use `publish` on current main then `activate` if that happens. An
already active deployment finishes. GitHub can replace a pending job. The
fixed VPS unit and file lock also prevent two writers. A manual `activate`
intentionally permits an earlier attested main ancestor and performs no rebuild.
Never use a PR, tag or a checkout selected by an input for deployment.

The VPS verifies fresh encrypted dump and recovery receipts, including the
backup service's ciphertext round trip. It verifies the digest's source,
workflow, SHA and hosted runner, then compares old and new migrations byte
for byte and with the database ledger. Changed migrations or production
Compose require a human-led release, schema compatibility review and a tested
database recovery plan. There is no override flag. Git HEAD follows the
selected release because the backup service records it. Only `GIT_SHA`
changes in the private environment file. A temporary Compose override pins
both services and disables startup migrations for this known-current schema.
Never run a generic Compose up on this installation. A service restart keeps
the selected image. Re-creation must use the deployment procedure.

The app restarts and must serve the right health body before the worker
restarts. This keeps the worker stop timeout outside the HTTP interruption.
Allow **11–17 seconds** until measured, and another interruption on rollback.
The logged replacement-to-ready duration includes startup and probe time.
Continuous availability would need a second ready app on another port,
proxy cutover and draining, plus compatibility and capacity checks. No proxy,
database or other site is restarted.

Public checks run from the VPS against the public TLS hostname through Caddy.
They verify the unauthorized response, HTML including closed registration,
manifest, versioned launch images and icons, service worker and linked code.
Both image IDs, new start times, a heartbeat after the worker started and
the unchanged database container are checked. A process exit, restart,
uncaught exception or structured log with an error or fatal level fails
the release. A handled delivery failure in plain text can be investigated
separately. A second verified backup completes
the transaction. A failure after replacement restores the prior checkout,
environment line and retained image, then repeats readiness checks. A failed
release stays red after successful recovery. For later manual rollback run
`activate` on main with the **previous** SHA and `sha256:…` in the summary.
Never restore a database automatically. If the unit fails to recover, the
host crashes or the workflow loses contact, stop new approvals, check the
unit and receipt privately and reconcile Git, the environment and both
containers before retrying. Use the private recovery procedure if necessary.

SSH was chosen because the existing operator already uses it and GitHub can
wait for a result and enforce approval. A polling VPS would avoid inbound
access but needs a trusted desired-release record, replay handling, polling
and a reporting path. Revisit if ingress is restricted.

The inherited tag-only `release.yml` remains separate. Its images cannot
pass this workflow's signer and branch checks. `close-prs.yml` retains the
documented policy of closing pull requests without checking out PR code.
It receives no production environment. The upstream-only issue webhook
could never run on this fork and has been removed. Browser E2E and native
releases are separate from these checks.

See GitHub's [environment controls](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments),
[GHCR authentication](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
and [attestation verifier](https://cli.github.com/manual/gh_attestation_verify).
