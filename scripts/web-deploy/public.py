"""Check the public HTTPS origin through the host proxy, including actual bytes."""
import hashlib
import http.client
import json
import re
import time

HOST = "teams.reciperoom.io"


def get(path, mime="application/json", status=200):
    connection = http.client.HTTPSConnection(HOST, timeout=8)
    try:
        connection.request("GET", path, headers={"Cache-Control": "no-cache"})
        response = connection.getresponse()
        body = response.read()
        if not body or response.status != status or response.headers.get_content_type() != mime:
            raise ValueError("public response")
        return body
    finally:
        connection.close()


def ready(sha):
    for _ in range(60):
        try:
            data = json.loads(get("/health"))
            if data.get("ok") is True and data.get("commit") == sha[:7] and data.get("storage") == "bucket":
                return
        except (ValueError, OSError, http.client.HTTPException):
            pass
        time.sleep(0.5)
    raise ValueError("public health")


def signin_index(signin):
    # Only allow the sign-in metadata emitted by main.ts at the end of head.
    signin, count = re.subn(
        rb'<meta name="recipe-room-providers" content="[^"]*" />(?:<meta name="recipe-room-oidc-name" content="[^"]*" />)?'
        rb'<meta name="recipe-room-sign-up" content="closed" /></head>', b'</head>', signin
    )
    if count != 1:
        raise ValueError("missing closed signup metadata")
    return signin


def verify(web):
    def match(path, body):
        if hashlib.sha256(body).hexdigest() != web[path.split("?")[0].lstrip("/")]:
            raise ValueError("public bytes")

    if json.loads(get("/api/me", status=401)) != {"error": {"code": "unauthorized"}}:
        raise ValueError("unexpected session response")
    page = get("/", "text/html")
    match("index.html", page)
    match("index.html", signin_index(get("/signin", "text/html")))
    for ext, mime in (("css", "text/css"), ("js", "text/javascript")):
        links = re.findall(r'(?:href|src)="(/assets/[\w.-]+\.' + ext + ')"', page.decode())
        if not links:
            raise ValueError("missing asset")
        for path in links:
            match(path, get(path, mime))
    manifest = get("/manifest.webmanifest", "application/manifest+json")
    match("manifest.webmanifest", manifest)
    for name in ("icon-512", "icon-maskable-512"):
        path, = [i["src"] for i in json.loads(manifest)["icons"]
                 if re.fullmatch(rf"/{name}\.png[?]v=[0-9]+", i["src"])]
        match(path, get(path, "image/png"))
    for size in ("640x1136", "1170x2532", "1320x2868"):
        path, = re.findall(r'href="(/launch/' + size + r'-dark\.png\?v=\d+)"', page.decode())
        match(path, get(path, "image/png"))
    match("/sw.js", get("/sw.js", "text/javascript"))
    match("/icon.svg", get("/icon.svg", "image/svg+xml"))
