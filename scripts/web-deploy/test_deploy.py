"""Use real release logic, files and HTTP assertions with fake commands and TLS."""
import base64
import contextlib
import datetime as dt
import hashlib
import io
import json
import os
import signal
import subprocess
from email.message import Message
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import deploy as d

OLD, NEW = "a" * 40, "b" * 40
DIGEST = "sha256:" + "c" * 64
PAIR = NEW + " " + DIGEST
TOKEN = "ghs_" + "test_only_" * 4 + "header.payload.signature"
LOGIN = base64.b64encode(("github-actions[bot]:" + TOKEN).encode()).decode()


def request(pair=PAIR, token=TOKEN):
    return io.BytesIO((pair + "\0" + token + "\n").encode())


VERIFIER = "/usr/local/lib/recipe-room-web/gh"
LEGACY = "recipe-room:" + OLD
IMAGE = "ghcr.io/declancowen/recipe-room-teams@"
PRIOR = IMAGE + "sha256:" + "d" * 64
CANDIDATE = IMAGE + DIGEST
ENV = b"COMPOSE_FILE=keep\nGIT_SHA=" + OLD.encode() + b"\nOTHER=still-private\n"
LAUNCH = ["/launch/" + size + "-dark.png?v=4" for size in ("640x1136", "1170x2532", "1320x2868")]
ICONS = ["/icon-512.png?v=3", "/icon-maskable-512.png?v=3"]
INDEX = ('<head><link href="/assets/page.css"><script src="/assets/page.js"></script>'
         + ''.join(f'<link href="{path}">' for path in LAUNCH) + '</head>').encode()
META = b'<meta name="recipe-room-providers" content="" /><meta name="recipe-room-sign-up" content="closed" />'
FAILED_LOGS = {
    "error level": 'ready\n{"level":"error","msg":"startup"}',
    "fatal level": '{"msg":"startup","level":"FATAL"}',
    "exception": "Uncaught Exception: configuration missing",
    "node exception": "  triggerUncaughtException(err, true /* fromPromise */);",
}
FILES = {"/index.html": INDEX, "/assets/page.css": b"css", "/assets/page.js": b"javascript",
         "/sw.js": b"worker", "/icon.svg": b"svg",
         "/manifest.webmanifest": json.dumps({"icons": [{"src": path} for path in ICONS]}).encode(),
         **{path: path.encode() for path in LAUNCH + ICONS}}
WEB = {path[1:].split("?")[0]: hashlib.sha256(data).hexdigest() for path, data in FILES.items()}
MIME = {"css": "text/css", "js": "text/javascript", "png": "image/png", "svg": "image/svg+xml",
        "webmanifest": "application/manifest+json"}


class Host:
    def __init__(self, *faults, prior=PRIOR):
        self.faults = faults
        self.calls, self.starts, self.checked = [], [], []
        self.head, self.prior = OLD, prior
        self.live = {"app": prior, "worker": prior, "postgres": "database"}
        self.started = dict.fromkeys(self.live, "2020-01-01T12:00:00.123456789Z")
        self.backups = 0

    def fail(self, name):
        self.calls.append(name)
        if name in self.faults:
            raise RuntimeError("private failure")

    def command(self, *args, stdin="", token=None, auth=None, **options):
        assert TOKEN not in repr(args) + stdin
        if args[0] == "findmnt":
            assert Path(args[-1]) == d.STATE / "auth"
            return "tmpfs" if "disk" not in self.faults else "ext4"
        if args[0] == VERIFIER or args[:2] == ("docker", "pull"):
            path = Path(auth)
            assert path.parent == d.STATE / "auth" and path.stat().st_mode & 0o777 == 0o700
            config = path / "config.json"
            assert config.stat().st_mode & 0o777 == 0o600
            assert json.loads(config.read_bytes()) == {"auths": {"ghcr.io": {"auth": LOGIN}}}
            assert token == (TOKEN if args[0] == VERIFIER else None)
            if "expired " + Path(args[0]).name in self.faults:
                raise RuntimeError("unauthorized " + TOKEN)
        else:
            assert not token and not auth and not list((d.STATE / "auth").iterdir())
        if args[0] == "runuser":
            assert "core.hooksPath=/dev/null" in args
            op = args[7]
            if op == "switch":
                assert "--no-overwrite-ignore" in args
                self.fail("checkout " + args[-1][0])
                self.head = args[-1]
            elif op == "rev-parse":
                return self.head
            elif op == "status":
                return " M tracked" if "dirty" in self.faults else ""
            elif op in ("fetch", "merge-base", "diff"):
                if op == "fetch":
                    assert "https://github.com/declancowen/recipe-room-teams.git" in args
                self.fail(op)
            else:
                raise AssertionError(args)
            return ""
        if args[0] == "systemctl":
            assert args[1:] == ("start", "recipe-room-teams-backup.service")
            self.backups += 1
            self.fail("backup " + self.head[0])
            if "stale" not in self.faults:
                artifacts = [dict(file="snapshot." + suffix, bytes=1, sha256="f" * 64,
                                  roundtrip_verified="unverified" not in self.faults)
                             for suffix in ("dump.age", "recovery.tar.age")]
                receipt = dict(commit=OLD if "wrong commit" in self.faults else self.head,
                               completed_utc=dt.datetime.now(dt.timezone.utc).isoformat(),
                               encryption="age X25519 public recipient", artifacts=artifacts)
                if "no recovery" in self.faults:
                    artifacts.pop()
                d.RECEIPT.write_text(json.dumps(receipt))
            return ""
        if args[0] == VERIFIER:
            assert args[1:4] == ("attestation", "verify", "oci://" + CANDIDATE)
            assert args[args.index("--repo") + 1] == "declancowen/recipe-room-teams"
            assert all(a in args for a in (NEW, "refs/heads/main", "declancowen/recipe-room-teams/.github/workflows/ci.yml",
                                           "--deny-self-hosted-runners"))
            self.fail("signature")
        elif args[:2] == ("docker", "pull"):
            assert args[2] == CANDIDATE
            self.fail("pull")
        elif args[:3] == ("docker", "image", "inspect"):
            ref = args[-1]
            sha = NEW if ref == CANDIDATE else OLD
            config = dict(User="root" if "root" in self.faults else "node",
                          Volumes={"bad": {}} if "volume" in self.faults else None,
                          Labels={"org.opencontainers.image.revision": sha})
            return json.dumps([dict(Id="id-" + sha, Config=config, Architecture="amd64")])
        elif args[:2] == ("docker", "run"):
            assert "--network" in args and "none" in args and "--read-only" in args and "--rm" in args
            assert "--user" not in args and "--env-file" not in args and stdin == "trusted"
            sha = args[args.index("-") + 1]
            assert ("legacy" in args) == (self.prior == LEGACY and sha == OLD)
            self.fail("inventory " + sha[0])
            return json.dumps(dict(web=WEB, migrations={"001.sql": sha if "edited" in self.faults else "same"}))
        elif args[:2] == ("docker", "inspect"):
            role = {"a": "app", "b": "worker", "c": "postgres"}[args[-1][0]]
            ref = self.live[role]
            sha = NEW if ref == CANDIDATE else OLD
            bad = "wrong image" in self.faults and role == "worker" and sha == NEW
            health = "unhealthy" if "sick " + sha[0] in self.faults else "healthy"
            state = dict(Status="running", StartedAt=self.started[role], Health=dict(Status=health))
            if sha == NEW and "exited " + role in self.faults:
                state["Status"] = "exited"
            restarts = int(sha == NEW and "restarted " + role in self.faults)
            if role == "postgres" and self.head == NEW and "database restarted" in self.faults:
                state["StartedAt"] = "2021-01-01T00:00:00Z"
            return json.dumps([dict(Config=dict(Image=ref), Id=args[-1], Image="other" if bad else "id-" + sha,
                                    RestartCount=restarts, State=state)])
        elif args[:2] == ("docker", "logs"):
            if self.head == NEW and args[-1].startswith("b"):
                for fault in self.faults:
                    if fault in FAILED_LOGS:
                        return FAILED_LOGS[fault]
            return 'ready\nworker: delivery failed with a temporary error\n{"level":"info","msg":"no fatal errors"}'
        elif list(args[:len(d.DC)]) == d.DC:
            rest = args[len(d.DC):]
            if rest[0] == "ps":
                return {"app": "a", "worker": "b", "postgres": "c"}[args[-1]] * 64
            if rest[0] == "exec":
                if args[-1] == "select name from schema_migration":
                    return "other.sql" if "missing" in self.faults else "001.sql"
                start = dt.datetime.fromisoformat(self.started["worker"]).timestamp()
                assert f"worker_seen_at > to_timestamp({start})" in args[-1]
                return "f" if "heartbeat " + self.head[0] in self.faults else "t"
            assert rest[:-1] == ("-f", "-", "up", "-d", "--no-build", "--pull", "never", "--no-deps", "--force-recreate")
            role = rest[-1]
            assert role in ("app", "worker")
            ref = CANDIDATE if self.head == NEW else self.prior
            services = json.loads(stdin)["services"]
            assert all(services[s]["image"] == ref and services[s]["environment"]["MIGRATE_ON_START"] == "0"
                       for s in ("app", "worker"))
            assert Path(".env").read_bytes() == ENV.replace(OLD.encode(), self.head.encode())
            self.starts.append((role, ref))
            self.live[role] = ref  # even partial Compose changes require rollback
            if self.head != NEW or "stale " + role not in self.faults:
                self.started[role] = dt.datetime.now(dt.timezone.utc).isoformat()
            self.fail(role + " " + self.head[0])
        else:
            raise AssertionError(args)
        return ""

    def request(self, method, path, headers):
        self.path = path
        self.checked.append(path)
        assert method == "GET"
        self.fail(path + " " + self.head[0])

    def getresponse(self):
        path = self.path
        self.status = 401 if path == "/api/me" else 200
        self.headers = Message()
        mime = "text/html" if path in ("/", "/signin") else MIME.get(path.split("?")[0].split(".")[-1], "application/json")
        self.headers["content-type"] = "text/plain" if "mime" in self.faults and self.head == NEW else mime
        return self

    def read(self):
        if self.head == NEW and "corrupt " + self.path in self.faults:
            return b"{}"
        return {"/": INDEX, "/signin": INDEX.replace(b"</head>", META + b"</head>"),
                "/health": json.dumps(dict(commit=self.head[:7], storage="bucket", ok=True)).encode(),
                "/api/me": b'{"error":{"code":"unauthorized"}}'}.get(self.path, FILES.get(self.path))

    def close(self):
        pass


class Release(unittest.TestCase):
    def exercise(self, *faults, prior=PRIOR):
        host = Host(*faults, prior=prior)
        with tempfile.TemporaryDirectory() as directory, contextlib.chdir(directory), \
                patch.object(d, "CONFIG", Path.cwd()), patch.object(d, "STATE", Path.cwd()), \
                patch.object(d, "RECEIPT", Path("last.json")), patch.object(d, "command", host.command), \
                patch.object(d.public.http.client, "HTTPSConnection", return_value=host), \
                patch.object(d.time, "sleep"), contextlib.redirect_stdout(io.StringIO()) as output, \
                contextlib.redirect_stderr(output):
            Path("app").symlink_to(".")
            Path("auth").mkdir(mode=0o700)
            Path("inventory.cjs").write_text("trusted")
            Path(".env").write_bytes(ENV + (b"GIT_SHA=duplicate\n" if "duplicate" in faults else b""))
            Path(".env").chmod(0o600)
            d.RECEIPT.write_bytes(b"{}")
            if faults:
                with self.assertRaises((ValueError, RuntimeError)):
                    d.main(request())
            else:
                self.assertEqual(d.main(request()), 0)
            host.receipt = Path("releases.log").read_text()
            self.assertNotIn("still-private", output.getvalue() + host.receipt)
            self.assertNotIn("private failure", output.getvalue() + host.receipt)
            self.assertEqual(list(Path("auth").iterdir()), [])
            for secret in (TOKEN, LOGIN):
                self.assertNotIn(secret, output.getvalue() + host.receipt)
                for path in Path.cwd().rglob("*"):
                    if path.is_file():
                        self.assertNotIn(secret.encode(), path.read_bytes())
            self.assertEqual(Path(".env").stat().st_mode & 0o777, 0o600)
            if "duplicate" not in faults and "ROLLBACK FAILED" not in host.receipt:
                self.assertEqual(Path(".env").read_bytes(), ENV if faults else ENV.replace(OLD.encode(), NEW.encode()))
        return host

    def test_boundary(self):
        for pair in ("", NEW, PAIR + "\n", PAIR.upper(), PAIR + " x", " " + PAIR, PAIR[:-1],
                     PAIR.replace(" ", "  "), "main latest", PAIR + "; true"):
            self.assertEqual(d.main(request(pair)), 2)

    def test_forced_shell_passes_only_the_fixed_command_and_bounded_input(self):
        shell = "/usr/local/lib/recipe-room-web/request"
        script = Path(__file__).with_name("request.sh").read_text()
        # Exercise the unprivileged login shell. Replace only the host privilege boundary.
        script = script.replace("/usr/bin/id -u", "echo 1000").replace("/usr/bin/sudo", "probe")
        self.assertNotIn("/usr/bin/sudo", script)
        script = 'probe() { [ "$#" -eq 2 ] && [ "$1" = -n ] && [ "$2" = "' + shell + '" ] || exit 1; cat; }\n' + script

        def feed(command, line, *args):
            return subprocess.run(["sh", "-c", script, shell, *args], input=line, capture_output=True,
                                  env={"PATH": "/usr/bin:/bin", "SSH_ORIGINAL_COMMAND": command})

        framed = feed(PAIR, (TOKEN + "\n").encode(), "-c", shell)
        self.assertEqual(framed.returncode, 0)
        self.assertEqual(framed.stdout, request().getvalue())
        self.assertEqual(framed.stderr, b"")
        self.assertEqual(feed(PAIR, b"", "-c", "id").returncode, 64)
        self.assertEqual(feed(PAIR, b"").returncode, 64)
        overflow = feed(PAIR, b"x" * 5000, "-c", shell)
        self.assertEqual(len(overflow.stdout), 113 + 2050)
        self.assertEqual(d.main(io.BytesIO(overflow.stdout)), 2)

    def test_wrong_verifier_checksum_stops_before_extraction(self):
        installer = Path(__file__).with_name("install.sh").read_text()
        function = installer.split("stage_verifier() {", 1)[1].split("\n}", 1)[0]
        with tempfile.TemporaryDirectory() as stage:
            script = """
set -euo pipefail
stage=$1
fail() { echo "$*" >&2; exit 1; }
curl() { printf invalid > "$stage/gh.tar.gz"; }
tar() { touch "$stage/extracted"; exit 9; }
stage_verifier() {
""" + function + "\n}\nstage_verifier"
            result = subprocess.run(["bash", "-c", script, "test", stage], capture_output=True)
            self.assertEqual(result.returncode, 1)
            self.assertIn(b"GitHub CLI checksum mismatch", result.stderr)
            self.assertFalse((Path(stage) / "extracted").exists())

    def test_installation_token_length_boundaries(self):
        with patch.object(Path, "resolve", side_effect=StopIteration):
            for token in ("ghs_" + "a" * 36, TOKEN, "ghs_" + "a" * 2044):
                with self.assertRaises(StopIteration):
                    d.main(request(token=token))

    def test_token_refused_before_any_state_access(self):
        raw = request().getvalue()
        bad = (b"", PAIR.encode(), raw[:-1], raw + b"\n", raw + b"x", raw.replace(b"\0", b"\n"),
               raw.replace(b"\0", b"\0\0"), raw.replace(b"ghs_", b"ghp_"), raw.replace(b".", b"\xff"))
        with patch.object(d.os, "chdir") as enter, patch.object(d, "command") as call:
            for data in bad:
                self.assertEqual(d.main(io.BytesIO(data)), 2)
            for token in ("", "ghs_", "ghs_" + "x" * 35, "ghs_" + "x" * 2045, TOKEN + " ", TOKEN + "\r",
                          TOKEN + "\n" + TOKEN, TOKEN + ";echo", TOKEN + "\0", TOKEN + "="):
                self.assertEqual(d.main(request(token=token)), 2)
            enter.assert_not_called()
            call.assert_not_called()

    def test_good(self):
        for previous in (LEGACY, PRIOR):
            host = self.exercise(prior=previous)
            self.assertEqual(host.backups, 2)
            self.assertEqual(host.calls[0], "backup a")
            self.assertLess(host.calls.index("signature"), host.calls.index("pull"))
            self.assertLess(host.calls.index("pull"), host.calls.index("checkout b"))
            self.assertEqual(host.starts, [("app", CANDIDATE), ("worker", CANDIDATE)])
            self.assertIn("Deployed " + NEW, host.receipt)
            self.assertIn("Previous " + OLD + " " + previous, host.receipt)
            self.assertEqual(set(host.checked), {"/", "/health", "/signin", "/api/me"} | (set(FILES) - {"/index.html"}))

    def test_preflight(self):
        for reason in ("dirty", "duplicate", "backup a", "stale", "no recovery", "unverified", "signature",
                       "fetch", "merge-base", "diff", "pull", "inventory a", "inventory b", "root",
                       "volume", "edited", "missing", "checkout b", "disk", "expired gh", "expired docker"):
            with self.subTest(reason=reason):
                host = self.exercise(reason)
                self.assertEqual(host.starts, [])
                self.assertEqual(host.head, OLD)

    def test_private_pull_lifetime_and_signal_cleanup(self):
        for interrupt in (VERIFIER, "docker", None):
            with self.subTest(interrupt=interrupt), tempfile.TemporaryDirectory() as directory, \
                    patch.object(d, "STATE", Path(directory)), patch.object(d.subprocess, "run") as run:
                mount = d.STATE / "auth"
                mount.mkdir()
                seen = []

                def execute(args, *, env, input, **kw):
                    self.assertNotIn(TOKEN, repr(args) + input)
                    if args[0] == "findmnt":
                        return subprocess.CompletedProcess(args, 0, "tmpfs")
                    folder = Path(env["DOCKER_CONFIG"])
                    self.assertEqual(folder.parent, mount)
                    self.assertEqual(env["HOME"], str(folder))
                    self.assertEqual(env.get("GH_TOKEN"), TOKEN if args[0] == VERIFIER else None)
                    self.assertIn(LOGIN, (folder / "config.json").read_text())
                    seen.append(args[0])
                    if args[0] == interrupt:
                        os.kill(os.getpid(), signal.SIGTERM)
                    return subprocess.CompletedProcess(args, 0, "")

                run.side_effect = execute
                before = signal.signal(signal.SIGTERM, d.interrupted)
                try:
                    with self.assertRaises(InterruptedError) if interrupt else contextlib.nullcontext():
                        d.fetch_image(NEW, CANDIDATE, TOKEN)
                finally:
                    signal.signal(signal.SIGTERM, before)
                self.assertEqual(seen, [VERIFIER] if interrupt == VERIFIER else [VERIFIER, "docker"])
                self.assertEqual(list(mount.iterdir()), [])

    def test_startup_checks(self):
        # Both healthy processes log a handled error. Only a genuine failure rolls back.
        self.assertIn("Deployed " + NEW, self.exercise().receipt)
        for reason in [*FAILED_LOGS, "exited app", "exited worker", "restarted app", "restarted worker"]:
            with self.subTest(reason=reason):
                host = self.exercise(reason)
                self.assertIn("Rollback verified", host.receipt)
                self.assertEqual(host.starts[-2:], [("app", PRIOR), ("worker", PRIOR)])

    def test_oidc_signin(self):
        oidc = (b'<meta name="recipe-room-providers" content="oidc" />'
                b'<meta name="recipe-room-oidc-name" content="Work &amp; Team" />'
                b'<meta name="recipe-room-sign-up" content="closed" />')
        with patch(__name__ + ".META", oidc):
            self.assertIn("Deployed " + NEW, self.exercise().receipt)

    def test_restore(self):
        reasons = ["app b", "worker b", "/health b", "heartbeat b", "sick b", "wrong image",
                   "mime", "backup b", "wrong commit", "stale worker", "stale app", "database restarted"]
        for reason in reasons + ["corrupt " + path for path in ["/health", "/", "/signin", "/api/me", *list(FILES)[1:]]]:
            with self.subTest(reason=reason):
                previous = LEGACY if reason == "app b" else PRIOR
                host = self.exercise(reason, prior=previous)
                self.assertEqual(host.starts[-2:], [("app", previous), ("worker", previous)])
                self.assertIn("Rollback verified", host.receipt)
                self.assertEqual(host.head, OLD)

    def test_rollback_failure_is_distinct(self):
        for reason in ("checkout a", "app a", "worker a", "/health a", "/signin a", "heartbeat a", "sick a"):
            with self.subTest(reason=reason):
                host = self.exercise("worker b", reason)
                self.assertIn("ROLLBACK FAILED", host.receipt)
                self.assertNotIn("Rollback verified", host.receipt)
                if reason != "checkout a":
                    self.assertEqual(host.starts[-1], ("worker", PRIOR))

    def test_atomic_failure_and_non_release_lines(self):
        with tempfile.TemporaryDirectory() as directory, contextlib.chdir(directory):
            path = Path(".env")
            path.write_bytes(ENV)
            path.chmod(0o600)
            with patch.object(d.os, "replace", side_effect=OSError("disk full")):
                with self.assertRaises(OSError):
                    d.write_revision(NEW)
            self.assertEqual(path.read_bytes(), ENV)
            self.assertEqual(list(Path().iterdir()), [path])
            d.write_revision(NEW)
            path.write_bytes(path.read_bytes() + b"ANOTHER=preserve\n")
            d.write_revision(OLD)
            self.assertEqual(path.read_bytes(), ENV + b"ANOTHER=preserve\n")

    def test_second_transaction_cannot_start(self):
        with tempfile.TemporaryDirectory() as directory, contextlib.chdir(directory), \
                patch.object(d, "CONFIG", Path.cwd()), patch.object(d, "STATE", Path.cwd()):
            Path("app").symlink_to(".")
            with Path("releases.log").open("a") as log:
                d.fcntl.flock(log, d.fcntl.LOCK_EX)
                with self.assertRaises(BlockingIOError):
                    d.main(request())


if __name__ == "__main__":
    unittest.main()
