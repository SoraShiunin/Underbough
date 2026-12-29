"""Use the same game page and unmodified media on the web and in the APK.

The standalone edition uses data URLs. For the server and Android, move
the larger strings out of the parser's path and address the original files
by content. Keep tiny effects inline so a collision never waits for I/O.
"""
import base64
import hashlib
import json
from pathlib import Path
import re

NAME = re.compile(r"[0-9a-f]{32}\.(?:webp|jpg|mp3)")
REFERENCE = re.compile(r'"/media/([0-9a-f]{32}\.(?:webp|jpg|mp3))"')
IMAGE = re.compile(r'"data:image/(webp|jpeg);base64,([A-Za-z0-9+/=]+)"')
SOUNDS = re.compile(r"(globalThis\.UNDERBOUGH_SOUND=)(\{[^\n]*?\});")


def filename(data, suffix):
    return hashlib.sha256(data).hexdigest()[:32] + "." + suffix


def standalone(page: str, folder: Path) -> str:
    """Inverse operation for a single playable file, including the music."""
    def inline(match):
        name = match[1]
        data = (folder / name).read_bytes()
        suffix = name.rsplit(".", 1)[1]
        if filename(data, suffix) != name:
            raise ValueError(f"Different content at {name}")
        tag = {"webp": "data:image/webp;base64,", "jpg": "data:image/jpeg;base64,", "mp3": ""}[suffix]
        return '"' + tag + base64.b64encode(data).decode("ascii") + '"'
    return REFERENCE.sub(inline, page)


def split(page: str, folder: Path) -> str:
    files = {}

    def add(encoded, suffix):
        data = base64.b64decode(encoded, validate=True)
        name = filename(data, suffix)
        files[name] = data
        return "/media/" + name

    def image(match):
        return '"' + add(match[2], "jpg" if match[1] == "jpeg" else "webp") + '"'

    def tracks(match):
        sounds = json.loads(match[2])
        for cue, encoded in sounds.items():
            if len(encoded) > 160_000:
                sounds[cue] = add(encoded, "mp3")
        return match[1] + json.dumps(sounds, separators=(",", ":")) + ";"

    shell, count = SOUNDS.subn(tracks, IMAGE.sub(image, page))
    if count != 1 or not files or set(REFERENCE.findall(shell)) != files.keys():
        raise ValueError("Unexpected game media layout")
    folder.mkdir(exist_ok=True)
    for name, data in files.items():
        path = folder / name
        if path.is_symlink() or path.resolve().parent != folder.resolve():
            raise ValueError("A packaged asset cannot be a link")
        if not path.exists() or path.read_bytes() != data:
            path.write_bytes(data)
    if standalone(shell, folder) != page:
        raise ValueError("Web and offline content diverged")
    print(f"Client {len(shell.encode('utf-8')):,} bytes plus {len(files)} reusable media files "
          f"({sum(map(len, files.values())):,} bytes)")
    return shell


def prune(folder: Path, page: str):
    """Only retire content-addressed outputs from previous invocations."""
    if not folder.exists():
        return
    keep = set(REFERENCE.findall(page))
    for path in folder.iterdir():
        if not NAME.fullmatch(path.name) or path.is_symlink() or not path.is_file():
            raise ValueError("Unexpected file in client media directory")
        if path.name not in keep:
            if filename(path.read_bytes(), path.suffix[1:]) != path.name:
                raise ValueError("Modified file in client media directory")
            path.unlink()
