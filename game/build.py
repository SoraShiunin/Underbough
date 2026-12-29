"""Build the standalone Underbough browser game using Python's standard library."""
import argparse
import hashlib
from array import array
import base64
from functools import lru_cache
import io
import math
import sys
import wave
from contextvars import ContextVar
import json
import os
import re
from pathlib import Path
import subprocess
from tempfile import NamedTemporaryFile, TemporaryDirectory


ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
ASSETS = ROOT / "assets"
REQUIRED_IMAGES = ("forest-bark-source.webp", "weathered-heartwood.webp", "forest-floor.webp", "spatial-foliage.webp", "spatial-leaves.webp", "biome-surfaces.webp")
REQUIRED_IMAGES += ("spray-meadows.webp", "spray-canopy.webp", "spray-shore.webp",
                    "spray-fringe.webp", "horizons.webp")
REQUIRED_IMAGES += ("cliff_side_diff_1k.jpg",
                    "cliff_side_nor_gl_1k.jpg",
                    "mud_forest_diff_1k.jpg",
                    "brown_mud_leaves_01_diff_1k.jpg",
                    "dry_ground_rocks_diff_1k.jpg")
IMAGE_TYPES = {".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}
# Local recordings are optional. Keep all supported slots available to the Workshop.
SOUNDS = ("menu-music", "music", "race-ambient", "race-first-light", "start", "branch", "hollow", "land", "finish",
          "sun-through-ferns", "the-glass-current", "the-amber-mile",
          "bird-backyard-pips", "bird-backyard-trill", "bird-woodland-whistle", "bird-woodland-twitter",
          "bird-woodland-answer", "bird-woodland-single", "bird-fontainebleau-wren", "bird-fontainebleau-chatter")
PASSAGE_IMAGE = "redwood-passage-bark.webp"
PASSAGE_SLATE = "redwood-wet-slate.webp"
PASSAGE_SOUND = "redwood-passage-creak"
PASSAGE_DIR = "hollow-passage"
PASSAGE_CAPS = {"root": 360, "flowerA": 112, "flowerB": 112, "prop": 96}
MODULES = (
    "landscapes.js", "journey-data.js", "brig-pack.js", "field-details.js",
    "blender-prop-pack.js", "spatial-blender-props.js", "habitat-pack.js",
    "spatial-world-shaders.js", "webgl.js", "spatial-gpu.js", "spatial-light.js", "spatial-sky-quality.js",
    "images.js", "habitat-audio.js", "sound.js", "route.js", "biomes.js", "weather.js", "biome-worlds.js", "biome-stamps.js", "spatial-renderer.js", "spatial-surface.js", "spatial-trail.js", "hollow-shaft.js",
    "spatial-forest.js", "spatial-biomes-geology.js", "spatial-biomes-foliage.js", "spatial-biomes.js", "spatial-props.js", "ball-craft.js", "spatial-hero.js", "spatial-landscape.js", "spatial-water.js", "spatial-v27.js", "spatial-v27-alder.js", "spatial-v27-bamboo.js", "spatial-v27-birch.js", "spatial-v27-fern.js", "spatial-v27-granite.js", "spatial-v27-heather.js", "spatial-v27-maple.js", "spatial-v27-ochre.js", "spatial-v27-redwood.js", "spatial-v27-silver.js", "spatial-biome-expansion.js", "spatial-biome-underwater.js", "spatial-biome-deserts.js", "spatial-v27-snowline.js", "spatial-hollow-passage.js",
    "spatial-craft.js", "journey-road.js", "sites-grove.js", "sites-peaks.js", "sites-tidal.js", "sites-desert.js", "sites-reef.js", "journey-sites.js",
    "spatial-obstacles.js", "spatial-contacts.js", "spatial-landmarks.js", "spatial-habitats.js", "spatial-understory.js", "spatial-effects.js", "spatial-course.js", "spatial-staging.js", "trail-reading.js", "time-ghost.js", "multi-bots.js", "multi-daily.js", "multi.js", "interface.js", "freecam.js", "journey-fx.js", "journey-visibility.js", "journey-camera.js", "journey.js", "main.js",
)
# The optional scenery worker borrows these inline scripts in their normal
# order. Keep textures, recordings, UI, network code and GPU setup out of it.
STAGING = {
    "landscapes.js", "journey-data.js", "brig-pack.js", "field-details.js",
    "blender-prop-pack.js", "spatial-blender-props.js", "route.js", "biomes.js",
    "weather.js", "biome-worlds.js", "spatial-renderer.js", "spatial-surface.js",
    "spatial-trail.js", "hollow-shaft.js", "spatial-forest.js", "spatial-biomes-geology.js",
    "spatial-biomes-foliage.js", "spatial-biomes.js", "spatial-props.js", "spatial-landscape.js",
    "spatial-water.js", "spatial-hollow-passage.js", "spatial-craft.js", "journey-road.js",
    "journey-sites.js", "spatial-obstacles.js", "spatial-contacts.js", "spatial-landmarks.js",
    "spatial-understory.js", "spatial-course.js", "spatial-staging.js", "journey-visibility.js",
}
INSERTION_POINT = "<!-- FOREST_MODULES -->"


# An unsaved Workshop preview may supply a few already validated inputs.
# Keep these request-local, even across nested previews and server threads.
_DRAFTS = ContextVar("underbough_drafts", default=None)


def read_bytes(path):
    drafts = _DRAFTS.get()
    return drafts[path] if drafts and path in drafts else path.read_bytes()


def read_text(path):
    return read_bytes(path).decode("utf-8").replace("\r\n", "\n")


def feature_paths():
    """Source-controlled modules, assembled at build time. No runtime loader."""
    folder = SRC / "features"
    if not folder.is_dir():
        return []
    return [p for p in sorted(folder.iterdir()) if p.is_dir() and not p.is_symlink()
            and re.fullmatch(r"[a-z][a-z0-9-]{0,47}", p.name)
            and (p / "feature.js").is_file()]


def feature_source(folder, suffix):
    p = folder / ("feature." + suffix)
    if p.is_symlink() or not p.resolve().is_relative_to((SRC / "features").resolve()):
        raise ValueError(f"{folder.name} must be a local source directory")
    return read_text(p) if p.is_file() else ""


def menu_art() -> str:
    """Keep each Freecam still in the client once. No external fetch or GPU texture atlas."""
    assets = ASSETS / "menu"
    views = sorted(assets.glob("[0-9][0-9]-*.webp"))
    if [v.name[:2] for v in views] != [f"{i:02}" for i in range(17)]:
        raise ValueError("Expected a single menu view per biome, in journal order")
    art = {"wordmark": assets / "underbough.webp", "stroke": assets / "stroke.webp"}
    art.update({f"view-{i}": view for i, view in enumerate(views)})
    styles = []
    for key, path in art.items():
        data = read_bytes(path)
        if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            raise ValueError(f"Bad menu artwork: {path.name}")
        encoded = base64.b64encode(data).decode("ascii")
        styles.append(f'--{key}:url("data:image/webp;base64,{encoded}");')
    return ":root{" + "".join(styles) + "}\n"


def embed_interface() -> str:
    """Keep the menu, fonts and type licenses available entirely offline."""
    css = "\n".join(read_text(SRC / name) for name in ("interface.css", "freecam.css", "journey.css"))
    css += "".join("\n" + feature_source(p, "css") for p in feature_paths())
    fonts = ASSETS / "type"
    families = (("fraunces-latin", "Fraunces"), ("hanken-grotesk-latin", "HankenGrotesk"))
    for stem, family in families:
        data = read_bytes(fonts / f"{stem}.woff2")
        license_text = (fonts / f"{family}-OFL.txt").read_text(encoding="utf-8")
        url = f'url("{stem}.woff2")'
        if not data.startswith(b"wOF2") or css.count(url) != 1 or "*/" in license_text:
            raise ValueError(f"Bad font resource for {family}")
        encoded = base64.b64encode(data).decode("ascii")
        css = css.replace(url, f'url("data:font/woff2;base64,{encoded}")')
        css += f"\n/*\n{license_text}\n*/"
    if "</style" in css.lower():
        raise ValueError("Invalid inline interface resource")
    return menu_art() + css


def embed_images() -> str:
    missing = [name for name in REQUIRED_IMAGES if not (ASSETS / name).is_file()]
    if missing:
        raise FileNotFoundError("Required artwork missing from assets/: " + ", ".join(missing))
    images = {}
    for name in REQUIRED_IMAGES:
        path = ASSETS / name
        mime = IMAGE_TYPES[path.suffix.lower()]
        data = read_bytes(path)
        valid = (
            (mime == "image/webp" and data[:4] == b"RIFF" and data[8:12] == b"WEBP")
            or (mime == "image/png" and data.startswith(b"\x89PNG\r\n\x1a\n"))
            or (mime == "image/jpeg" and data.startswith(b"\xff\xd8\xff"))
        )
        if not valid:
            raise ValueError(f"{name} does not contain a valid {mime} header")
        images[name] = f"data:{mime};base64," + base64.b64encode(data).decode("ascii")
        print(f"Embedded {name} ({len(data):,} bytes)")
    passage_bytes = 0
    for name in (PASSAGE_IMAGE, PASSAGE_SLATE):
        tile = ASSETS / PASSAGE_DIR / name
        if not tile.is_file():
            continue
        data = read_bytes(tile)
        passage_bytes += len(data)
        if passage_bytes > 160_000:
            raise ValueError("Redwood passage images must total no more than 160 KB")
        if not (len(data) > 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"):
            raise ValueError(f"{name} must be a WebP")
        images[name] = "data:image/webp;base64," + base64.b64encode(data).decode("ascii")
        print(f"Embedded {name} ({len(data):,} bytes)")
    return json.dumps(images, separators=(",", ":")).replace("<", "\\u003c")


# A short bank of real transients. The source stays ordinary mono WAV so
# the Workshop can play, replace and rebuild every take independently.
FOLEY = (
    "log", "oak", "plank", "crack", "split", "twig", "cane", "joint", "thump",
    "bounce", "tap", "timber", "stone", "slab", "chips", "rattle", "shard", "pottery",
    "gravel", "skid", "grit", "dirt", "sand", "drift", "ice", "fissure", "crust",
    "snow", "powder", "slide", "rush", "duff", "foliage", "bracken", "frond", "resin",
    "peel", "mud", "peat", "splash", "wake", "spray", "droplets", "reef", "surge",
    "foam", "swell", "stream", "depth", "air", "breeze", "roll",
)


@lru_cache(maxsize=1)
def _companding_table():
    # 8-bit logarithmic PCM. Reserve zero for exact silence. Pairs of plus
    # and minus codes share a magnitude, leaving the midpoint unused.
    scale = 127 / math.log(256)
    def code(i):
        value = i if i < 32768 else 65536 - i
        mag = round(math.log1p(value * (255 / 32768)) * scale)
        return mag | (128 if i >= 32768 and mag else 0)
    return bytes(map(code, range(65536)))


@lru_cache(maxsize=80)
def _foley_clip(data):
    with wave.open(io.BytesIO(data), 'rb') as f:
        frames = f.getnframes()
        if (f.getnchannels(), f.getframerate(), f.getsampwidth()) != (1, 24000, 2):
            raise ValueError("Choose mono 16-bit PCM at 24 kHz")
        if not 480 <= frames <= 48000:
            raise ValueError("Use a clip between 20 ms and 2 seconds")
        pcm = f.readframes(frames)
        if len(pcm) != 2 * frames:
            raise ValueError("Incomplete recording")
    samples = array("H")
    samples.frombytes(pcm)
    if sys.byteorder == "big":
        samples.byteswap()
    table = _companding_table()
    return base64.b64encode(bytes(map(table.__getitem__, samples))).decode("ascii")


def embed_foley():
    clips = {}
    for key in FOLEY:
        path = ASSETS / "foley" / (key + ".wav")
        if not path.is_file():
            continue
        try:
            clips[key] = _foley_clip(read_bytes(path))
        except (wave.Error, EOFError, ValueError) as err:
            raise ValueError(f"Check the field recording {key}.wav. {err}") from err
    return json.dumps(clips or None, separators=(",", ":"))


def embed_sounds() -> str:
    sounds = {}
    for cue in SOUNDS:
        path = ASSETS / "audio" / (cue + ".mp3")
        if not path.is_file():
            continue
        data = read_bytes(path)
        if not (data.startswith(b"ID3") or (len(data) > 2 and data[0] == 0xff and data[1] & 0xe0 == 0xe0)):
            raise ValueError(f"{path.name} does not contain a valid MP3 header")
        sounds[cue] = base64.b64encode(data).decode("ascii")
        print(f"Embedded audio/{path.name} ({len(data):,} bytes)")
    creak = ASSETS / PASSAGE_DIR / (PASSAGE_SOUND + ".mp3")
    if creak.is_file():
        data = read_bytes(creak)
        if not(48 < len(data) <= 24_000 and (data.startswith(b"ID3") or data[0] == 255 and data[1] & 224 == 224)):
            raise ValueError(f"{creak.name} must be a compact MP3 no larger than 24 KB")
        sounds[PASSAGE_SOUND] = base64.b64encode(data).decode("ascii")
        print(f"Embedded {creak.name} ({len(data):,} bytes)")
    return json.dumps(sounds, separators=(",", ":"))


def embed_passage_meshes() -> str:
    path = ASSETS / PASSAGE_DIR / "mesh-pack.json"
    if not path.is_file():
        return "null"
    payload = read_bytes(path)
    if len(payload) > 100_000:
        raise ValueError("Redwood passage meshes exceed the 100 KB source budget")
    data = json.loads(payload)
    if not isinstance(data, dict) or set(data) != {"schema", "parts"} or data["schema"] != 1:
        raise ValueError("Expected Redwood passage mesh schema 1")
    parts = data["parts"]
    if not isinstance(parts, dict) or not parts or set(parts) - PASSAGE_CAPS.keys():
        raise ValueError("Unexpected Redwood passage art part")
    limits = ((-.501, .501), (-.001, 1.001), (-.501, .501), (-12, 12), (-12, 12))
    for key, model in parts.items():
        if not isinstance(model, dict) or set(model) != {"v", "f"}:
            raise ValueError(f"{key}: expected vertices and triangle indices")
        v, f = model["v"], model["f"]
        if not isinstance(v, list) or not isinstance(f, list) or not(3 <= len(v) <= 3 * PASSAGE_CAPS[key] and 1 <= len(f) <= PASSAGE_CAPS[key]):
            raise ValueError(f"{key}: triangle or vertex budget exceeded")
        for point in v:
            if not isinstance(point, list) or len(point) != 5 or any(
                type(q) not in (float, int) or not a <= q <= b for q, (a, b) in zip(point, limits)
            ):
                raise ValueError(f"{key}: positions or UV are not finite, normalized data")
        for cell in f:
            if not isinstance(cell, list) or len(cell) != 6 or any(type(q) is not int for q in cell) or len(set(cell[:3])) != 3 or any(
                q < 0 or q >= len(v) for q in cell[:3]
            ) or any(q < 0 or q > 255 for q in cell[3:]):
                raise ValueError(f"{key}: invalid triangle/color data")
    return json.dumps(data, separators=(",", ":"), allow_nan=False)


def render_page(compile_engine: bool = False, preview_script: str = "", *, drafts=None) -> str:
    if compile_engine and drafts:
        raise ValueError("A draft preview cannot compile gameplay")
    scope = _DRAFTS.set(drafts)
    try:
        return _assemble(compile_engine, preview_script)
    finally:
        _DRAFTS.reset(scope)


ENGINE = ROOT / "engine"
ENGINE_FILE = SRC / "underbough.wasm"
ENGINE_TAG = ENGINE / "wasm.json"
BLOOD_VERSION = "blood 0.0.23 (#5451f8f8, store vintage #ce5d0f30)"


def blood_sources():
    paths = sorted(ENGINE.glob("*.blood"))
    if not paths or ENGINE / "package.blood" not in paths:
        raise ValueError("Missing Blood package")
    for p in paths:
        if not re.fullmatch(r"[a-z][a-z0-9_]*\.blood", p.name) or p.resolve() != p or not p.is_file():
            raise ValueError("Unexpected Blood source " + p.name)
    return paths


def blood_command(*args, capture=False):
    compiler = os.environ.get("BLOOD_BIN", "blood")
    version = subprocess.run([compiler, "--version"], cwd=ENGINE, check=True, capture_output=True, text=True)
    if version.stdout.strip() != BLOOD_VERSION:
        raise ValueError("This project requires " + BLOOD_VERSION)
    return subprocess.run([compiler, *args], cwd=ENGINE, check=True, capture_output=capture, text=True)


def blood_digest():
    digest = hashlib.sha256()
    for path in blood_sources():
        digest.update(path.name.encode() + b"\0" + path.read_bytes().replace(b"\r\n", b"\n") + b"\0")
    return digest.hexdigest()


def engine_bytes(rebuild=False):
    """Compile the pinned gameplay package, or validate the bundled offline copy."""
    dest, stamp = ENGINE_FILE, ENGINE_TAG
    digest = blood_digest()
    if rebuild:
        with TemporaryDirectory(dir=ROOT) as temp:
            artifact = Path(temp) / dest.name
            blood_command("build", "underbough.race", "--target", "wasm32-unknown-unknown",
                          "--emit", "cdylib", "-o", str(artifact), "--release")
            if digest != blood_digest():
                raise ValueError("Blood sources changed during compilation. Run the command again.")
            blob = artifact.read_bytes()
            if not blob.startswith(b"\0asm\1\0\0\0") or b"ub_race" not in blob:
                raise ValueError("Invalid Blood build")
            info = {"sources": digest, "wasm": hashlib.sha256(blob).hexdigest()}
            tag = Path(temp) / stamp.name
            tag.write_bytes((json.dumps(info, indent=2) + "\n").encode())
            os.replace(artifact, dest)
            os.replace(tag, stamp)
    wasm = read_bytes(dest)
    if not wasm.startswith(b"\0asm\1\0\0\0"):
        raise ValueError("Invalid WebAssembly module")
    if json.loads(read_text(stamp)) != {"sources": digest, "wasm": hashlib.sha256(wasm).hexdigest()}:
        raise ValueError("Blood sources and binary differ. Run python build-multi.py --compile")
    return wasm


def _assemble(compile_engine: bool, preview_script: str) -> str:
    """Assemble release inputs in memory. Preview tools never write dist."""
    from tools.scene_data import read_source
    read_source()
    wasm = engine_bytes(compile_engine)
    template = read_text(SRC / "game.html")
    if template.count("/* INTERFACE */") != 1:
        raise ValueError("Missing game stylesheet slot")
    template = template.replace("/* INTERFACE */", embed_interface())
    if template.count(INSERTION_POINT) != 1:
        raise ValueError("The HTML template needs exactly one module insertion point")
    wasm_data = base64.b64encode(wasm).decode("ascii")
    scripts = [f"<script>const UNDERBOUGH_WASM='{wasm_data}';\nglobalThis.UNDERBOUGH_ASSETS={embed_images()};\nglobalThis.UNDERBOUGH_SOUND={embed_sounds()};\nglobalThis.UNDERBOUGH_FOLEY={embed_foley()};\nglobalThis.UNDERBOUGH_PASSAGE={embed_passage_meshes()};</script>"]
    bridge = read_text(SRC / "blood.js")
    if "</script" in bridge.lower():
        raise ValueError("Invalid Blood host script")
    scripts.append("<script data-ub-stage>\n" + bridge + "\n</script>")
    for filename in MODULES:
        if filename == "main.js":
            for p in feature_paths():
                feature = feature_source(p, "js")
                if "</script" in feature.lower():
                    raise ValueError(f"{p.name} contains a literal HTML closing script tag")
                scripts.append("<script>\n((shell,world)=>{\n'use strict';\n" + feature +
                               "\n})(document.getElementById('shell'),document.getElementById('world'));\n</script>")
        code = read_text(SRC / filename)
        if "</script" in code.lower():
            raise ValueError(f"{filename} contains a literal HTML closing script tag")
        stage = filename in STAGING or filename.startswith(("sites-", "spatial-v27", "spatial-biome-"))
        tag = "<script data-ub-stage>" if stage else "<script>"
        scripts.append(f"{tag}\n{code}\n</script>")
    if preview_script:
        scripts.append(f"<script>\n{preview_script}\n</script>")
    return template.replace(INSERTION_POINT, "\n".join(scripts))


def build(compile_engine: bool) -> None:
    page = render_page(compile_engine)
    DIST.mkdir(exist_ok=True)
    with NamedTemporaryFile(dir=DIST, delete=False) as temporary:
        temporary.write(page.encode("utf-8"))
    os.chmod(temporary.name, 0o644)
    os.replace(temporary.name, DIST / "index.html")
    print(f"Built dist/index.html ({len(page.encode('utf-8')):,} bytes)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compile", action="store_true", help="recompile Blood gameplay for WebAssembly first")
    build(parser.parse_args().compile)
