"""Authoring data shared by the standalone builder and the local scene editor."""
import base64
import hashlib
import json
import math
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src/landscapes.js"
PREFIX = "// Edit with tools/workshop.py or by hand. The array index is the existing biome id.\nconst U_SCENES="
SLIDERS = {
    "sun": (.45, 1.65), "bearing": (-75, 75), "mist": (0, 1.4),
    "wind": (0, 1.7), "canopy": (0, 1), "height": (0, .54), "growth": (.4, 1.6),
    "ridgeRelief": (0, 50), "ridgeDetail": (0, 1.6)
}
# Conservative lateral allowances measured on the editable board. The
# through-arches have two foundations and use their dedicated site planner.
MODELS = {
    "swordFern": ("Sword fern", 1.6), "matriarch": ("Redwood", 6),
    "aspen": ("Aspen", 3.5), "maple": ("Maple", 5.5), "willow": ("Willow", 6),
    "mangrove": ("Mangrove", 7), "bamboo": ("Bamboo", 7.3), "fir": ("Fir", 5.3),
    "jellycap": ("Jelly cap", 6.4), "datePalm": ("Date palm", 5),
    "basalt": ("Basalt columns", 9), "slate": ("Slate", 9.2),
    "serac": ("Ice spire", 9.5), "mesa": ("Mesa", 14),
    "salt": ("Salt crystal", 3), "antler": ("Antler coral", 2.2), "tables": ("Table reef", 6.3)
}


class StaleEdit(ValueError):
    """The source on disk no longer matches the editor's last read."""


def number(value, lower, upper):
    return type(value) in (float, int) and math.isfinite(value) and lower <= value <= upper


CONTACTS = ("branch", "leaf", "puddle", "hole", "land")
TUNING = {"volume": (0, 1.35), "pitch": (-9, 9), "decay": (.55, 1.5)}


def validate_objects(objects, name, count):
    if type(objects) is not dict or set(objects) != set(CONTACTS):
        raise ValueError(f"{name} requires the four obstacle types and the landing sound")
    for kind, data in objects.items():
        spec = {"voice", *TUNING}
        if kind != "land":
            spec.update(("color", "edge", "model", "detail"))
        if type(data) is dict and "sample" in data:
            spec.add("sample")
            if not isinstance(data["sample"], str) or len(data["sample"]) > 128000:
                raise ValueError(f"{kind} needs at most two seconds of mono audio")
            size = len(base64.b64decode(data["sample"], validate=True))
            if not 960 <= size <= 96000 or size % 2:
                raise ValueError(f"Bad {kind} 24 kHz PCM sample")
        if type(data) is not dict or set(data) != spec:
            raise ValueError(f"Unknown settings for {name} {kind}")
        for key in ("model", "voice"):
            if key in data and (type(data[key]) is not int or data[key] not in range(count)):
                raise ValueError(f"Unknown {kind} {key}")
        for key in ("color", "edge"):
            if key in data and (type(data[key]) is not str or not re.fullmatch("[0-9a-f]{6}", data[key])):
                raise ValueError(f"Invalid {kind} colour")
        for key, limits in {**TUNING, "detail": (.55, 1.4)}.items():
            if key in data and not number(data[key], *limits):
                raise ValueError(f"{kind} {key} must stay within {limits}")


def validate(rows):
    names = re.findall(r"\{name:'([^']+)',caption:", (ROOT / "src/biomes.js").read_text(encoding="utf-8"))
    if not isinstance(rows, list) or not names or len(rows) != len(names):
        raise ValueError("One landscape per existing biome is required")
    sample_total = 0
    for row, name in zip(rows, names):
        keys = {"name", "key", "sky", "beam", "ridgeTint", "horizon", "view", "props", "objects", *SLIDERS}
        if type(row) is not dict or set(row) != keys or row["name"] != name:
            raise ValueError(f"Expected {name} and its source fields in save order")
        validate_objects(row["objects"], name, len(names))
        sample_total += sum(len(obj.get("sample", "")) for obj in row["objects"].values())
        if sample_total > 3 * 1024 * 1024:
            raise ValueError("Keep the combined encoded impact audio below 3 MiB")
        for field, bounds in SLIDERS.items():
            if not number(row[field], *bounds):
                raise ValueError(f"{name} {field} must stay within {bounds}")
        for key in ("beam", "sky", "ridgeTint"):
            if not isinstance(row[key], str) or not re.fullmatch("[0-9a-f]{6}", row[key]):
                raise ValueError(f"{name} {key} needs six lowercase hex digits")
        if type(row["horizon"]) is not int or row["horizon"] not in range(4):
            raise ValueError("Unrecognised horizon")
        if row["view"] not in ("clean", "grove", "channel", "aurora", "oasis"):
            raise ValueError("Unrecognised journal camera")
        if type(row["key"]) is not list or len(row["key"]) != 3 or not all(number(v, .3, 2) for v in row["key"]):
            raise ValueError("Invalid daylight multiplier")
        if not isinstance(row["props"], list) or len(row["props"]) > 4:
            raise ValueError("Each landscape can add up to four recurring placements")
        for prop in row["props"]:
            if type(prop) is not dict or set(prop) != {"model", "x", "at", "repeat", "size", "yaw"}:
                raise ValueError("Invalid placement fields")
            model = prop["model"]
            if not isinstance(model, str) or model not in MODELS:
                raise ValueError("Choose a model from the habitat board")
            for field, bounds in (("x", (-45, 45)), ("at", (0, 159)), ("repeat", (48, 512)),
                                  ("size", (.25, 1.8)), ("yaw", (-180, 180))):
                if not number(prop[field], *bounds):
                    raise ValueError(f"Invalid {model} {field}")
            if abs(prop["x"]) < 7 + MODELS[model][1] * prop["size"]:
                raise ValueError(f"Move {model} farther from the path or reduce its scale")


def read_source():
    if SOURCE.is_symlink() or SOURCE.resolve().parent != (ROOT / "src").resolve():
        raise ValueError("Expected the regular landscapes source")
    contents = SOURCE.read_bytes()
    text = contents.decode().replace("\r\n", "\n").rstrip()
    if not text.startswith(PREFIX) or not text.endswith(";"):
        raise ValueError("Unexpected landscape file format")
    data = json.loads(text[len(PREFIX):-1])
    validate(data)
    return data, hashlib.sha256(contents).hexdigest()


def encode(rows):
    validate(rows)
    raw = ",\n".join("  " + json.dumps(row, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
                       for row in rows)
    return (PREFIX + "[\n" + raw + "\n];\n").encode()


def save(rows, expected):
    data = encode(rows)
    tmp = None
    try:
        with NamedTemporaryFile(dir=SOURCE.parent, delete=False) as handle:
            tmp = Path(handle.name)
            handle.write(data)
        if expected != read_source()[1]:
            raise StaleEdit("Landscapes changed on disk. Reload before saving.")
        os.replace(tmp, SOURCE)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)
    return hashlib.sha256(data).hexdigest()
