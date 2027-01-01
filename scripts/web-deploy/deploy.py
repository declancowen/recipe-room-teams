#!/usr/bin/python3 -IB
"""Root-owned, installed separately. No shell, source imports or caller-selected paths."""
import base64
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
import time

CONFIG = Path("/etc/recipe-room-web")
STATE = Path("/var/lib/recipe-room-web")
RECEIPT = Path("/var/lib/recipe-room-teams-backup/last-success.json")
REPO = "declancowen/recipe-room-teams"
IMAGE = f"ghcr.io/{REPO}@"
SHA = r"[a-f0-9]{40}"
DIGEST = r"sha256:[a-f0-9]{64}"
PROJECT = "recipe-room-teams"
DC = ["docker", "compose", "-p", PROJECT, "-f", "docker-compose.prod.yml", "-f", "docker-compose.vps.yml"]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import public


def require(condition):
    if not condition:
        raise ValueError("release guard")


def command(*args, stdin="", token=None, auth=None, logs=False, timeout=90):
    env = {"PATH": "/usr/local/bin:/usr/bin:/usr/sbin:/bin", "HOME": str(STATE)}
    if auth:
        env.update(HOME=auth, DOCKER_CONFIG=auth, GH_CONFIG_DIR=auth, XDG_CACHE_HOME=auth,
                   TMPDIR=auth, GH_NO_UPDATE_NOTIFIER="1", GH_PROMPT_DISABLED="1")
    if token:
        env["GH_TOKEN"] = token
    result = subprocess.run(args, input=stdin, text=True, env=env, timeout=timeout, check=True,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT if logs else subprocess.PIPE,
                            umask=0o022 if args[0] == "runuser" else 0o077)
    return result.stdout.strip()


def fetch_image(sha, ref, token):
    # The fixed systemd unit provides an isolated, non-swappable tmpfs here.
    mount = STATE / "auth"
    require(command("findmnt", "-n", "-o", "FSTYPE", "--mountpoint", str(mount)) == "tmpfs")
    with tempfile.TemporaryDirectory(dir=mount) as auth:
        # Supply Docker's standard login record directly. No persistent credential helper.
        login = base64.b64encode(("github-actions[bot]:" + token).encode()).decode()
        with (Path(auth) / "config.json").open("x") as config:
            os.fchmod(config.fileno(), 0o600)
            json.dump({"auths": {"ghcr.io": {"auth": login}}}, config)
        command("/usr/local/lib/recipe-room-web/gh", "attestation", "verify", "oci://" + ref, "--repo", REPO,
                "--signer-workflow", REPO + "/.github/workflows/ci.yml", "--source-ref", "refs/heads/main",
                "--source-digest", sha, "--deny-self-hosted-runners", token=token, auth=auth)
        command("docker", "pull", ref, timeout=300, auth=auth)


def git(*args):
    return command("runuser", "-u", Path.cwd().owner(), "--", "git", "-c", "core.hooksPath=/dev/null", *args)


def sql(query):
    return command(*DC, "exec", "-T", "postgres", "psql", "-XAt", "-v", "ON_ERROR_STOP=1",
                   "-U", "tracker", "-d", "tracker", "-c", query)


def backup(sha):
    prior = RECEIPT.read_bytes()
    start = int(time.time())
    command("systemctl", "start", "recipe-room-teams-backup.service", timeout=600)
    raw = RECEIPT.read_bytes()
    require(raw != prior)
    receipt = json.loads(raw)
    completed = dt.datetime.fromisoformat(receipt["completed_utc"]).timestamp()
    require(start <= completed <= time.time() and receipt["commit"] == sha)
    require(receipt["encryption"] == "age X25519 public recipient")
    files = receipt["artifacts"]
    require(len(files) == 2)
    for suffix in (".dump.age", ".recovery.tar.age"):
        artifact, = [item for item in files if item["file"].endswith(suffix)]
        require(artifact["bytes"] > 0 and re.fullmatch("[0-9a-f]{64}", artifact["sha256"])
                and artifact["roundtrip_verified"] is True)
    return receipt["completed_utc"]


def inspect_image(ref, sha):
    info, = json.loads(command("docker", "image", "inspect", ref))
    config = info["Config"]
    require(config["User"] == "node" and not config.get("Volumes") and info["Architecture"] == "amd64")
    args = ["docker", "run", "--rm", "-i", "--network", "none", "--read-only", "--pull", "never",
            "--entrypoint", "node", info["Id"], "-", sha]
    if ref == "recipe-room:" + sha:
        args.append("legacy")  # The current, locally built predecessor has no baked inventory.
    else:
        require(config["Labels"]["org.opencontainers.image.revision"] == sha)
    data = json.loads(command(*args, stdin=(CONFIG / "inventory.cjs").read_text()))
    return info["Id"], data


def container(service):
    cid = command(*DC, "ps", "-q", service)
    require(re.fullmatch("[a-f0-9]{64}", cid))
    info, = json.loads(command("docker", "inspect", cid))
    require(info["State"]["Status"] == "running")
    return info


def write_revision(sha):
    path = Path(".env")
    info = path.lstat()
    require(not path.is_symlink() and path.is_file() and info.st_mode & 0o777 == 0o600)
    original = path.read_bytes()
    require(len(re.findall(rb"(?m)^[ \t]*(?:export\s+)?GIT_SHA\b.*$", original)) == 1)
    content, count = re.subn(rb"(?m)^GIT_SHA=[a-f0-9]{40}$", b"GIT_SHA=" + sha.encode(), original)
    require(count == 1)
    if content == original:
        return
    with tempfile.NamedTemporaryFile(dir=".", delete=False) as file:
        try:
            file.write(content)
            file.flush()
            os.fchown(file.fileno(), info.st_uid, info.st_gid)
            os.fsync(file.fileno())
            os.replace(file.name, path)
        finally:
            Path(file.name).unlink(missing_ok=True)


def schema(inventory):
    names = sql("select name from schema_migration").splitlines()
    require(sorted(names) == sorted(inventory["migrations"]) and names)


def startup_failure(line):
    # A caught job failure can appear on stderr even when the process is healthy.
    if re.match(r"^\s*(?:triggerUncaughtException\(|uncaught(?:\s*exception|\s+\w*error)(?::|$))", line, re.I):
        return True
    if not line.lstrip().startswith("{"):
        return False
    try:
        record = json.loads(line)
    except json.JSONDecodeError:
        return False
    return str(record.get("level", "")).lower() in ("error", "fatal")


def check_runtime(image_id, postgres, requested):
    worker = container("worker")
    started = dt.datetime.fromisoformat(worker["State"]["StartedAt"]).timestamp()
    require(started >= requested)
    for _ in range(45):
        beat = sql(f"select worker_seen_at > to_timestamp({started}) and worker_seen_at between "
                   "now() - interval '3 minutes' and now() from instance_setting where id and community")
        if beat == "t" and container("app")["State"]["Health"]["Status"] == "healthy":
            break
        time.sleep(2)
    else:
        raise ValueError("worker heartbeat or app health")
    for service in ("app", "worker"):
        running = container(service)
        require(running["Image"] == image_id and running["RestartCount"] == 0)
        require(dt.datetime.fromisoformat(running["State"]["StartedAt"]).timestamp() >= requested)
        require(service != "worker" or running["Id"] == worker["Id"])
        logs = command("docker", "logs", running["Id"], logs=True)
        require(not any(startup_failure(line) for line in logs.splitlines()))
    current = container("postgres")
    require((current["Id"], current["State"]["StartedAt"]) == postgres)


def select(sha):
    git("switch", "--no-overwrite-ignore", "--detach", sha)
    require(git("rev-parse", "HEAD") == sha)
    write_revision(sha)


def switch(sha, ref, image, postgres, report, *, rollback=False):
    image_id, inventory = image
    # Override both source-build definitions for these calls only. Never
    # apply incoming Compose changes or let either process migrate on its own.
    settings = {"image": ref, "pull_policy": "never", "environment": {"MIGRATE_ON_START": "0"}}
    override = json.dumps({"services": {"app": settings, "worker": settings}})
    up = [*DC, "-f", "-", "up", "-d", "--no-build", "--pull", "never", "--no-deps", "--force-recreate"]
    requested = time.time()
    started = time.monotonic()
    try:
        command(*up, "app", stdin=override)
        public.ready(sha)
        report(f"Public health ready {time.monotonic() - started:.1f}s after requesting app replacement")
    finally:
        if rollback:
            # A proxy outage must not strand the worker on the rejected image.
            command(*up, "worker", stdin=override)
    if not rollback:
        # Keep the worker's stop grace period outside the HTTP interruption.
        command(*up, "worker", stdin=override)
    report("Checking public bodies")
    public.verify(inventory["web"])
    report("Checking worker heartbeat, container identity and logs")
    check_runtime(image_id, postgres, requested)
    schema(inventory)


def deploy(sha, digest, token, report):
    ref = IMAGE + digest
    old = git("rev-parse", "HEAD")
    require(re.fullmatch(SHA, old) and not git("status", "--porcelain", "--untracked-files=no"))
    original = Path(".env").read_bytes()
    require(re.findall(rb"(?m)^[ \t]*(?:export\s+)?GIT_SHA\b.*$", original) == [b"GIT_SHA=" + old.encode()])
    app, worker, db = (container(service) for service in ("app", "worker", "postgres"))
    postgres = (db["Id"], db["State"]["StartedAt"])
    previous = app["Config"]["Image"]
    require(previous == "recipe-room:" + old or re.fullmatch(re.escape(IMAGE) + DIGEST, previous))
    require(app["Image"] == worker["Image"] and previous == worker["Config"]["Image"])
    report(f"Previous {old} {previous}")
    if previous.startswith("recipe-room:"):
        report("Local predecessor. Use the private manual rollback procedure for this first release")
    report("Checking encrypted backup")
    report("Verified backup " + backup(old))
    report("Checking main ancestry")
    git("fetch", "--no-tags", "--no-recurse-submodules", "https://github.com/" + REPO + ".git", "refs/heads/main")
    git("merge-base", "--is-ancestor", sha, "FETCH_HEAD")
    report("Checking compatibility. Migration or production Compose changes need operator review")
    git("diff", "--exit-code", "--quiet", old, sha, "--", "server/migrations", "docker-compose.prod.yml",
        "docker-compose.vps.yml", ".env")
    report("Checking retained and candidate images and migration ledger")
    prior = inspect_image(previous, old)
    require(prior[0] == app["Image"])
    report("Verifying main provenance and pulling the private image")
    fetch_image(sha, ref, token)
    del token
    candidate = inspect_image(ref, sha)
    require(prior[1]["migrations"] == candidate[1]["migrations"])
    schema(candidate[1])
    require(Path(".env").read_bytes() == original)
    report(f"Activating {sha} {ref}")
    replacing = False
    try:
        select(sha)
        replacing = True
        switch(sha, ref, candidate, postgres, report)
        report("Checking final backup")
        report("Verified final backup " + backup(sha))
        report(f"Deployed {sha} {ref}")
    except Exception:
        report("Activation failed. Restoring previous pair")
        try:
            select(old)
            if replacing:
                switch(old, previous, prior, postgres, report, rollback=True)
        except Exception:
            report("ROLLBACK FAILED. Operator recovery required")
            raise
        report(f"Rollback verified {old} {previous}" if replacing else "Metadata restored. Containers unchanged")
        raise


def main(stream):
    # One 112-byte SSH command, NUL, one bounded installation-token line, EOF.
    # Installation tokens include both the old short and new stateless formats.
    frame = stream.readline(2163)
    if not re.fullmatch(rb"[a-f0-9]{40} sha256:[a-f0-9]{64}\0ghs_[A-Za-z0-9._-]{36,2044}\n", frame) or stream.read(1):
        return 2
    signal.alarm(0)
    pair, token = frame[:-1].decode("ascii").split("\0")
    del frame
    os.chdir((CONFIG / "app").resolve(strict=True))
    with (STATE / "releases.log").open("a") as receipt:
        fcntl.flock(receipt, fcntl.LOCK_EX | fcntl.LOCK_NB)

        def report(message):
            # Do not let a broken SSH pipe or a full log disk prevent recovery.
            try:
                print(dt.datetime.now(dt.timezone.utc).isoformat(), message, file=receipt, flush=True)
            except OSError:
                pass
            try:
                print(message + "\n", flush=True)
            except OSError:
                pass

        report("Requested " + pair)
        deploy(*pair.split(" "), token, report)
    return 0


def interrupted(*_):
    raise InterruptedError("release interrupted")


if __name__ == "__main__":
    try:
        for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP, signal.SIGALRM):
            signal.signal(sig, interrupted)
        os.umask(0o077)
        if len(sys.argv) != 1:
            sys.exit(2)
        signal.alarm(15)
        sys.exit(main(sys.stdin.buffer))
    except Exception:
        # Neither Docker output, command exceptions nor application logs may cross SSH.
        sys.exit("Release failed. Inspect the private release log.")
