"""The local Workshop's fixed catalogue. Never interpret a browser path as a filesystem path."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import NamedTemporaryFile

import build
from tools import scene_data as source

MEDIA = {**build.IMAGE_TYPES, ".mp3": "audio/mpeg", ".wav": "audio/wav", ".woff2": "font/woff2"}
LIMIT = 4 * 1024 * 1024
SCENES = "src/landscapes.js"


def compiled_input(key):
    return key.startswith(("engine/", "worker/"))


def catalog():
    """Only inputs consumed by this game. Never offer tools, settings, dependencies or build outputs."""
    inputs = [build.SRC / name for name in (*build.MODULES, "game.html", "interface.css", "freecam.css", "journey.css",
                                              "blood.js")]
    inputs += [p for p in build.blood_sources() if p.name != "package.blood"]
    inputs += [build.ROOT / "worker" / name for name in ("entry.mjs", "rooms.mjs")]
    for folder in build.feature_paths():
        inputs.extend(folder / name for name in ("feature.js", "feature.css"))
    assets = build.ASSETS
    inputs += [assets / name for name in build.REQUIRED_IMAGES]
    inputs += [assets / "menu" / name for name in ("underbough.webp", "stroke.webp")]
    inputs += sorted((assets / "menu").glob("[0-9][0-9]-*.webp"))
    inputs += [assets / "type" / (name + ".woff2") for name in ("fraunces-latin", "hanken-grotesk-latin")]
    inputs += [assets / "audio" / (name + ".mp3") for name in build.SOUNDS]
    inputs += [assets / "foley" / (name + ".wav") for name in build.FOLEY]
    inputs += [assets / build.PASSAGE_DIR / name for name in
               (build.PASSAGE_IMAGE, build.PASSAGE_SLATE, build.PASSAGE_SOUND + ".mp3", "mesh-pack.json")]
    return {p.relative_to(build.ROOT).as_posix(): p for p in inputs if p.is_file()}


def checked(files, key):
    if not isinstance(key, str) or key not in files:
        raise ValueError("Choose an existing game input")
    path = files[key]
    if path.is_symlink() or path.resolve(strict=True) != path or not path.is_file() or path.stat().st_nlink != 1:
        raise ValueError("Only ordinary files in this project can be edited")
    if path.stat().st_size > LIMIT:
        raise ValueError("This input exceeds the 4 MiB editor limit")
    return path


def listing():
    return [{"path": key, "bytes": p.stat().st_size, "type": MEDIA.get(p.suffix, "text"),
             "preview": not compiled_input(key)} for key, p in sorted(catalog().items())]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(key):
    path = checked(catalog(), key)
    data = path.read_bytes()
    value = base64.b64encode(data).decode("ascii") if path.suffix in MEDIA else data.decode("utf-8")
    return {"path": key, "revision": digest(data), "value": value}


def search(query):
    if not isinstance(query, str) or not 2 <= len(query) <= 128:
        raise ValueError("Enter 2 to 128 characters")
    files = catalog()
    term = query.lower()
    hits = []
    for key in sorted(files):
        if files[key].suffix in MEDIA:
            continue
        path = checked(files, key)
        for i, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            at = line.lower().find(term)
            if at >= 0:
                hits.append({"path": key, "line": i, "snippet": line[max(0, at-44):at+len(term)+52].strip()})
                if len(hits) >= 240:
                    return {"items": hits, "limited": True}
    return {"items": hits, "limited": False}


def decode(files, change):
    if type(change) is not dict or set(change) != {"path", "value", "revision"}:
        raise ValueError("Expected one game input, its content and its original revision")
    key, value = change["path"], change["value"]
    path = checked(files, key)
    if not isinstance(value, str) or not value:
        raise ValueError("Choose nonempty content")
    original = path.read_bytes()
    if digest(original) != change["revision"]:
        raise source.StaleEdit(f"{key} changed on disk. Reload this file before saving.")
    if path.suffix in MEDIA:
        data = base64.b64decode(value, validate=True)
    else:
        if "\0" in value:
            raise ValueError("Expected UTF-8 text")
        text = value.replace("\r\n", "\n")
        if key == "src/journey-data.js":
            from tools import journey
            text = journey.encode(journey.parse(text))
        if key == SCENES:
            text = text.rstrip()
            if not text.startswith(source.PREFIX) or not text.endswith(";"):
                raise ValueError("Keep the landscape array header and semicolon")
            return path, source.encode(json.loads(text[len(source.PREFIX):-1]))
        if key == "src/biomes.js":
            names = re.findall(r"\{name:'([^']+)',caption:", text)
            if names != [s["name"] for s in source.read_source()[0]]:
                raise ValueError("Keep the biome identifiers and order so existing rides and saves remain valid")
        if b"\r\n" in original:
            text = text.replace("\n", "\r\n")
        data = text.encode("utf-8")
    if not 0 < len(data) <= LIMIT:
        raise ValueError("Use a file up to 4 MiB")
    return path, data


def prepare(changes):
    if not isinstance(changes, list) or len(changes) > 160 + len(build.FOLEY):
        raise ValueError("Expected a list of game inputs")
    files = catalog()
    out = {}
    for item in changes:
        path, data = decode(files, item)
        if path in out:
            raise ValueError("One draft per file")
        if not compiled_input(item["path"]):
            out[path] = data
    return out


def check_js(path, data):
    # Optional Node syntax pass on stdin. Never execute submitted code, load
    # packages, interpret a shell command or pass a user-supplied filename.
    if path.suffix not in (".js", ".mjs"):
        return
    node = shutil.which("node")
    if not node or Path(node).resolve().is_relative_to(build.ROOT):
        return
    mode = "module" if path.suffix == ".mjs" else "commonjs"
    if path.name == "feature.js":
        data = b"((shell,world)=>{\n'use strict';\n" + data + b"\n});"
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("NODE_")}
    try:
        proc = subprocess.run([node, "--check", "--input-type=" + mode], cwd=build.ROOT, env=env,
                              input=data, capture_output=True, timeout=8)
    except subprocess.TimeoutExpired as err:
        raise ValueError("The syntax check timed out. The original file is intact.") from err
    if proc.returncode:
        text = proc.stderr.decode("utf-8", "replace")
        reason = re.search(r"SyntaxError: ([^\r\n]+)", text)
        line = re.search(r"\[stdin\]:(\d+)", text)
        where = f" on line {max(1, int(line[1]) - (2 if path.name == 'feature.js' else 0))}" if line else ""
        raise ValueError("Syntax error" + where + ". " + (reason[1][:144] if reason else "Check your source."))


def save(change):
    # Preflight the same client packer used for release, then check the hash
    # again immediately before the single atomic replacement.
    files = catalog()
    path, data = decode(files, change)
    check_js(path, data)
    if not compiled_input(change["path"]):
        build.render_page(drafts={path: data})
    temp = None
    try:
        with NamedTemporaryFile(dir=path.parent, delete=False) as handle:
            temp = Path(handle.name)
            handle.write(data)
        if digest(checked(files, change["path"]).read_bytes()) != change["revision"]:
            raise source.StaleEdit("This file changed on disk. Reload it to see the newer version.")
        os.replace(temp, path)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)
    return {"path": change["path"], "revision": digest(data), "bytes": len(data)}
