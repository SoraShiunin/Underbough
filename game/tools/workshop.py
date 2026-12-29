"""Loopback-only Underbough authoring. No build copies, dependencies or publishing."""
import argparse
import base64
import contextlib
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
from pathlib import Path
import os
import re
import secrets
import subprocess
import sys
import threading
import time
import webbrowser
from tempfile import NamedTemporaryFile

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
sys.path.insert(0, str(PROJECT))
import build
from tools import scene_data as source, workshop_files as project_files

UI = HERE / "workshop"
LOCK = threading.Lock()
TOKEN = secrets.token_hex(24)


def new_feature(name):
    if (not re.fullmatch(r"[a-z][a-z0-9-]{0,47}", name)
            or re.fullmatch(r"con|prn|aux|nul|com[0-9]|lpt[0-9]", name)):
        raise ValueError("Use lowercase letters, numbers and hyphens, starting with a letter")
    modules = build.SRC / "features"
    if modules.resolve() != modules:
        raise ValueError("Expected the regular features folder")
    folder = modules / name
    if folder.exists() or folder.is_symlink():
        raise ValueError("That feature already exists")
    folder.mkdir(parents=True, exist_ok=False)
    (folder / "feature.js").write_text(
        "// shell and world are the live game elements. CSS can follow shell.dataset.view.\n"
        "const layer=document.createElement('div');\n"
        f"layer.id='feature-{name}';\n"
        "layer.setAttribute('aria-hidden','true');\n"
        "shell.append(layer);\n", encoding="utf-8")
    (folder / "feature.css").write_text(
        f"#feature-{name}{{position:absolute;inset:0;pointer-events:none}}\n"
        f"#shell:not([data-view=title]) #feature-{name}{{display:none}}\n", encoding="utf-8")
    print("Created", folder)


def source_stamp():
    files = [*project_files.catalog().values(), UI / "preview.js", UI / "trail.js"]
    files.extend([build.ENGINE_FILE, build.ENGINE_TAG, build.ENGINE / "package.blood"])
    return hashlib.sha256(repr([(p.name, p.stat().st_mtime_ns) for p in files]).encode()).hexdigest()



def preview():
    # Build exactly the same HTML in RAM with local-only camera controls.
    # This never touches dist, gameplay sources, accounts or preferences.
    with contextlib.redirect_stdout(io.StringIO()):
        script = "\n".join((UI / name).read_text(encoding="utf-8") for name in ("trail.js", "preview.js"))
        return build.render_page(preview_script=script).encode()


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False
    last = 0
    cache = None
    stamp = ""


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def send(self, data, kind="application/json", status=200):
        if not isinstance(data, bytes):
            data = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'self'; "
                         "object-src 'none'; base-uri 'none'; form-action 'none'; "
                         "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; "
                         "img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; "
                         "connect-src 'self' data: blob:; worker-src 'self' blob:")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def valid(self):
        return (self.headers.get("Host") == self.server.host and
                self.headers.get("Sec-Fetch-Site", "none") in ("same-origin", "none"))

    def do_GET(self):
        if not self.valid():
            return self.send({}, status=403)
        if self.path not in ("/", "/preview", "/scenes", "/status", "/workshop.js", "/workshop.css", "/objects.js", "/project.js", "/project.css", "/controls.js", "/favicon.ico"):
            return self.send({}, status=404)
        self.server.last = time.monotonic()
        try:
            if self.path == "/":
                return self.send((UI / "index.html").read_bytes(), "text/html")
            if self.path == "/favicon.ico":
                return self.send(b"", status=204)
            if self.path in ("/workshop.css", "/workshop.js", "/objects.js", "/project.js", "/project.css", "/controls.js"):
                mime = "text/css" if self.path.endswith(".css") else "text/javascript"
                return self.send((UI / self.path[1:]).read_bytes(), mime)
            if self.path == "/status":
                return self.send({"stamp": source_stamp()})
            if self.path == "/scenes":
                rows, rev = source.read_source()
                return self.send({"scenes": rows, "revision": rev, "models": source.MODELS, "bounds": source.SLIDERS,
                                  "token": TOKEN, "write": self.server.write, "stamp": source_stamp(), "tuning": source.TUNING})
            with LOCK:
                stamp = source_stamp()
                if stamp != self.server.stamp:
                    self.server.cache = preview()
                    self.server.stamp = stamp
                data = self.server.cache
            self.send(data, "text/html")
        except (OSError, ValueError, TypeError) as err:
            self.send({"error": str(err)}, status=422)

    def do_POST(self):
        if (not self.valid() or self.headers.get("Origin") != "http://" + self.server.host or
                not secrets.compare_digest(self.headers.get("X-Workshop", "").encode(), TOKEN.encode())):
            return self.send({}, status=403)
        if self.path == "/close":
            self.send({"closed": True})
            self.server.closing = True
            return
        read = {"/list", "/file", "/search", "/draft"}
        write = {"/save", "/replace", "/feature"}
        if (self.path not in read and (self.path not in write or not self.server.write)
                or self.headers.get("Content-Type") != "application/json"):
            return self.send({}, status=403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            limit = {"/draft": 24 << 20, "/replace": 6 << 20, "/save": 4 << 20}.get(self.path, 2048)
            if not 0 < size <= limit or self.headers.get("Transfer-Encoding"):
                return self.send({}, status=413)
            request = json.loads(self.rfile.read(size))
            if not isinstance(request, dict):
                raise ValueError("Expected Workshop data")
            with LOCK, contextlib.redirect_stdout(io.StringIO()):
                if self.path == "/list":
                    result = {"files": project_files.listing()}
                elif self.path == "/file":
                    result = project_files.read(request.get("path"))
                elif self.path == "/search":
                    result = project_files.search(request.get("query"))
                elif self.path == "/draft":
                    drafts = project_files.prepare(request.get("changes"))
                    if "scenes" in request and source.SOURCE not in drafts:
                        drafts[source.SOURCE] = source.encode(request["scenes"])
                    result = build.render_page(drafts=drafts).encode()
                elif self.path == "/replace":
                    result = project_files.save(request)
                elif self.path == "/feature":
                    name = request.get("name")
                    if not isinstance(name, str):
                        raise ValueError("Choose a feature name")
                    new_feature(name)
                    result = {"path": "src/features/" + name + "/feature.js"}
                else:
                    if set(request) != {"scenes", "revision"}:
                        raise ValueError("Expected scenes and source revision")
                    result = {"revision": source.save(request["scenes"], request["revision"]),
                              "stamp": source_stamp()}
            if self.path == "/draft":
                self.send(result, "text/html")
            else:
                self.send(result)
        except source.StaleEdit as err:
            self.send({"error": str(err)}, status=409)
        except (OSError, ValueError, TypeError, RecursionError, OverflowError) as err:
            self.send({"error": str(err)}, status=422)


def journal(indices, rows, check):
    if indices == ["all"]:
        ids = list(range(len(rows)))
    else:
        ids = list(dict.fromkeys(int(i) for i in indices))
        if not ids or any(i < 0 or i >= len(rows) for i in ids):
            raise ValueError(f"Choose one or more picture numbers from 0 to {len(rows)-1}, or all")
    stamp = source_stamp()
    paths = sorted((build.ASSETS / "menu").glob("[0-9][0-9]-*.webp"))
    if ([p.name[:2] for p in paths] != [f"{i:02}" for i in range(len(rows))]
            or any(p.is_symlink() or p.resolve().parent != build.ASSETS / "menu" for p in paths)):
        raise ValueError("Check existing journal asset filenames before updating pictures")
    hook = """(()=>{
      const choose=UFreecam.prototype.choose;
      UFreecam.prototype.choose=function(id){window.frameCamera=this;return choose.call(this,id)};
    })()"""
    with contextlib.redirect_stdout(io.StringIO()):
        html = build.render_page(preview_script=hook)
    command = ["node", str(UI / "journal.cjs"), *map(str, ids)]
    result = subprocess.run(command, input=html.encode(), stdout=subprocess.PIPE, cwd=PROJECT)
    if result.returncode:
        raise ValueError("Could not take journal pictures. Check Chrome, Playwright and sharp.")
    images = [base64.b64decode(b, validate=True) for b in json.loads(result.stdout)]
    if len(images) != len(ids) or any(b[8:12] != b"WEBP" for b in images):
        raise ValueError("Incomplete journal capture")
    if stamp != source_stamp():
        raise ValueError("Game source changed during capture. Please run the command again")
    count = 0
    for i, data in zip(ids, images):
        same = paths[i].read_bytes() == data
        if not same and not check:
            with NamedTemporaryFile(dir=paths[i].parent, delete=False) as handle:
                tmp = Path(handle.name)
                handle.write(data)
            try:
                os.replace(tmp, paths[i])
            finally:
                tmp.unlink(missing_ok=True)
        count += int(not same)
        print(paths[i].name, "unchanged" if same else "differs" if check else "updated")
    print(len(ids), "pictures rendered,", count, "different")
    if check and count:
        sys.exit(1)


def gameplay(args):
    """Machine-oriented commands, available to the local CLI only."""
    parser = argparse.ArgumentParser(prog="workshop.py blood")
    parser.add_argument("command", choices=["list", "show", "check", "test", "build", "status"])
    parser.add_argument("name", nargs="?", help="local function name or test filter")
    options = parser.parse_args(args)
    action, name = options.command, options.name
    if action not in ("show", "test") and name:
        parser.error("Use a name only with show or test")
    if action == "list":
        files = []
        for path in build.blood_sources():
            if path.name == "package.blood":
                continue
            text = path.read_text(encoding="utf-8")
            files.append({"file": "engine/" + path.name, "exports": re.findall(r'@export\("(ub_\w+)"\)', text),
                          "functions": re.findall(r'^(?:pub|priv) fn (\w+)\(', text, re.M),
                          "revision": project_files.digest(path.read_bytes())})
        print(json.dumps(files))
    elif action == "show":
        if not name or not re.fullmatch(r"(underbough\.)?[a-z][a-z_0-9]*", name):
            parser.error("Expected an Underbough function name")
        build.blood_command("show", name if "." in name else "underbough." + name, "--json")
    elif action == "test":
        build.blood_command("test", *(["-k", name] if name else []), "--json")
    elif action == "check":
        build.blood_command("check")
        build.blood_command("lint")
    else:
        wasm = build.engine_bytes(action == "build")
        print(json.dumps({"bytes": len(wasm), "sha256": project_files.digest(wasm),
                          "compiler": build.BLOOD_VERSION, "sources": build.blood_digest()}))


def main():
    if sys.argv[1:2] == ["blood"]:
        return gameplay(sys.argv[2:])
    if sys.argv[1:2] == ["journey"]:
        from tools.journey import cli
        return cli(sys.argv[2:])
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-open", action="store_true", help="print the local URL without opening a browser")
    parser.add_argument("--read-only", action="store_true", help="preview without allowing source writes")
    parser.add_argument("--check", action="store_true", help="validate all landscape data and list features")
    parser.add_argument("--new-feature", metavar="slug", help="scaffold a new feature and exit")
    parser.add_argument("--cards", metavar="ID", nargs="+", help="refresh selected journal pictures or all, use --check to compare only")
    args = parser.parse_args()
    if args.new_feature and (args.cards or args.check or args.read_only):
        parser.error("--new-feature is a separate write command")
    if args.new_feature:
        return new_feature(args.new_feature)
    rows, _ = source.read_source()
    if args.cards:
        return journal(args.cards, rows, args.read_only or args.check)
    if args.check:
        print(len(build.engine_bytes()), "bytes of verified Blood gameplay")
        print(len(rows), "landscapes and", sum(len(r["props"]) for r in rows), "authored placements")
        print("Features", ", ".join(p.name for p in build.feature_paths()))
        return
    with Server(("127.0.0.1", 0), Handler) as server:
        server.host = "127.0.0.1:" + str(server.server_port)
        server.write = not args.read_only
        server.closing = False
        url = "http://" + server.host + "/"
        print("Workshop", url, flush=True)
        if not args.no_open:
            webbrowser.open(url)
        server.timeout = 1
        server.last = time.monotonic()
        while not server.closing and time.monotonic() - server.last < 240:
            server.handle_request()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except (OSError, ValueError, subprocess.CalledProcessError) as err:
        sys.exit(str(err))
