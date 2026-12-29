"""Machine interface for Underbough. No HTTP, browser, profile or local server."""
import argparse
import json
import math
import re
import shutil
import subprocess
import sys

import build
from tools import scene_data, workshop_files as files

KEY = "src/journey-data.js"
PREFIX = "// Machine-editable with tools/workshop.py journey. Stable order follows the riding journal.\nconst U_JOURNEY = "
TYPES = ("eclipse", "meteor", "aurora", "moths", "bloom", "mist", "plankton")
SURFACES = ("moss", "grass", "leaves", "stone", "mud", "dust", "snow", "spray", "spores", "silt", "sand", "brine")
GLAZES = ("heartwood", "agate", "vein", "frost", "foam")
EXTRAS = ("crystal", "flower", "fern", "coral", "pebble", "frond", "rush",
          "rosette", "spar", "talus", "basalt", "sponge", "cap")


def require(ok, field):
    if not ok:
        raise ValueError(f"Invalid journey field {field}")


def shape(d, fields, label):
    require(type(d) is dict and set(d) == set(fields), label)


def valid_string(v):
    return isinstance(v, str) and 0 < len(v.strip()) <= 160 and "<" not in v and not any(ord(c) < 32 for c in v)


def check(d, label, **rules):
    shape(d, rules, label)
    for k, rule in rules.items():
        v = d[k]
        if rule is str:
            ok = valid_string(v)
        elif rule is bool:
            ok = type(v) is bool
        elif isinstance(rule, tuple) and isinstance(rule[0], str):
            ok = v in rule
        elif callable(rule):
            ok = rule(v)
        else:
            ok = type(v) in (int, float) and math.isfinite(v) and rule[0] <= v <= rule[1]
            if len(rule) == 3:
                ok = ok and type(v) is int
        require(ok, f"{label}.{k}")


def validate(d):
    shape(d, "version route camera interaction events render rewards regions".split(), "root")
    require(d["version"] == 1, "version")
    check(d["route"], "route", landmarkSpacing=(2, 8, int), station=(95, 116), jitter=(0, 7),
          splitLength=(56, 76), fastWidth=(1.34, 2.8), detour=(2, 5), cut=(.8, 1.65),
          shortcutGain=(0, 6), jumpEvery=(1, 10, int), jumpHeight=(.35, 1.5),
          bank=(0, 1.55), viewLength=(48, 86), secretEvery=(1, 12, int))
    cam = d["camera"]
    group = lambda v: type(v) is dict
    check(cam, "camera", default=("follow", "low", "first"), lean=(0, .14), speedFov=(0, .17),
          lookAhead=(7, 23), follow=group, low=group, first=group, replay=group)
    for name in ("follow", "low", "first"):
        check(cam[name], name, height=(.95, 4.7), back=(0, .5) if name == "first" else (2.9, 7), fov=(.62, 1.5))
    check(cam["replay"], "camera.replay", seconds=(2, 12), hz=(12, 45, int), speed=(.15, 1.75),
          distance=(3, 10), orbit=(0, 1.56))
    check(d["interaction"], "interaction", spacing=(.25, 1.08), remember=(12, 98),
          wetSeconds=(1, 40), coatSeconds=(1, 72), displace=(.12, 1.5), shyRadius=(8, 24),
          grassBend=(0, 1.12), emitRate=(0, 26), contactDebris=(0, 2))
    check(d["events"], "events", first=(0, 5000), interval=(520, 8000), duration=(6, 25),
          nightMeteors=bool, solarDimming=(0, .95), amount=(0, 1))
    render = d["render"]
    check(render, "render", maxSiteTriangles=(100, 16000, int), maxSmallTriangles=(80, 6500, int),
          footTolerance=(.02, .75), frameTargetMs=(10, 36), slowMs=(20, 72),
          recoverySeconds=(1, 30), farLimit=(370, 616), impostors=bool, occlusion=bool, adaptive=bool)
    require(render["frameTargetMs"] < render["slowMs"], "render.slowMs")
    check(d["rewards"], "rewards", discoveries=(1, 3, int), badges=lambda v: isinstance(v, list) and 1 <= len(v) <= 32)
    for i, b in enumerate(d["rewards"]["badges"]):
        check(b, f"rewards.badges.{i}", event=("cuts", "dives", "leaps", "places", "skies", "hidden"),
              name=str, goal=(1, 1000000, int), hint=str)
        require(b["event"] != "places" or b["goal"] <= 51, "places goal")
    colors = lambda v: isinstance(v, str) and re.fullmatch("[a-f0-9]{6}", v)
    regions = d["regions"]
    require(type(regions) is list and len(regions) == 17, "regions")
    labels = set("Redwood Shoal Rally Alpine Solstice Moonstone Custom __proto__ constructor prototype".split())
    names = [s["name"] for s in scene_data.read_source()[0]]
    for i, r in enumerate(regions):
        loc = f"regions.{i}"
        check(r, loc, name=lambda v: v == names[i], note=str, handling=group, surface=group, course=group,
              sky=TYPES, enamel=group, sites=lambda v: type(v) is list and len(v) == 3)
        check(r["handling"], loc+".handling", grip=(.18, 2.5), drag=(-3, 5),
              gravity=(.45, 1.7), spring=(.5, 1.32), bounce=(0, .69), current=(0, 1.1))
        check(r["surface"], loc+".surface", trail=SURFACES, stain=colors,
              dirt=(0, 1), water=(0, 1), scatter=(0, 2), life=(0, 2))
        check(r["course"], loc+".course", bank=(0, 1.6), split=(0, 1), launch=(.53, 1.4), frequency=(.1, 1),
              gallery=("roots", "fern", "wood", "granite", "sandstone", "ice", "bamboo", "slate",
                       "spores", "basalt", "reef", "salt"), ridge=(.85, 4.8))
        check(r["enamel"], loc+".enamel", title=str, finish=GLAZES,
              colors=lambda v: type(v) is list and len(v) == 3 and all(colors(s) for s in v))
        title = r["enamel"]["title"]
        require(title not in labels, loc+".enamel.title")
        labels.add(title)
        for j, site in enumerate(r["sites"]):
            sub = f"{loc}.sites.{j}"
            check(site, sub, title=str, form=(0, 16, int), variant=(0, 2, int),
                  height=(.85, 1.52), width=(.94, 1.29), length=(.75, 1.21),
                  light=(.5, 1.45), flip=bool, ornaments=lambda v: type(v) is list and len(v) <= 12)
            for k, item in enumerate(site["ornaments"]):
                check(item, f"{sub}.ornaments.{k}", kind=EXTRAS, x=( -28, 28), z=(-19, 19),
                      size=(.08, 3.2), turn=(-7, 7))
                require(abs(item["x"]) >= 6.7+item["size"]*.72, sub+".ornaments.x")
    return d


def parse(raw):
    s = raw.rstrip().replace("\r\n", "\n")
    require(s.startswith(PREFIX) and s.endswith(";"), KEY)
    return validate(json.loads(s[len(PREFIX):-1]))


def encode(data):
    return PREFIX + json.dumps(validate(data), ensure_ascii=False, indent=2, allow_nan=False) + ";\n"


def field(root, key, replace=False, value=None):
    if key in ("", ".") and not replace:
        return root
    loc = key.split(".")
    for n, k in enumerate(loc):
        if type(root) is list:
            require(k.isdecimal() and int(k) < len(root), key)
            k = int(k)
        else:
            require(type(root) is dict and k in root, key)
        if replace and n == len(loc)-1:
            root[k] = value
        root = root[k]
    return root


def audit(data, region, short):
    node = shutil.which("node")
    if not node:
        raise ValueError("Geometry audit requires Node")
    program = build.ROOT / "tools" / "workshop" / "journey.cjs"
    params = {"data": data, "region": region, "short": short}
    run = subprocess.run([node, str(program)], input=json.dumps(params), encoding="utf-8",
                         capture_output=True, cwd=build.ROOT, timeout=100)
    if run.returncode:
        raise ValueError(run.stderr[:1600])
    return json.loads(run.stdout)


def main(args):
    p = argparse.ArgumentParser(prog="workshop.py journey")
    p.add_argument("op", choices=["get", "set", "patch", "audit", "catalog", "read", "write", "search", "schema"])
    p.add_argument("key", nargs="?", default="")
    p.add_argument("value", nargs="?")
    p.add_argument("--expect", help="Require a matching source SHA-256")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--region", type=int, choices=range(17))
    p.add_argument("--short", action="store_true")
    a = p.parse_args(args)
    if a.op == "catalog":
        return {"paths": sorted(files.catalog())}
    if a.op == "read":
        return files.read(a.key)
    if a.op == "search":
        return files.search(a.key)
    if a.op == "write":
        change = json.load(sys.stdin)
        if change["path"] == KEY:
            stats = audit(parse(change["value"]), None, True)
            require(stats["ok"], stats["errors"][:3])
        if a.dry_run:
            files.prepare([change])
            return {"valid": True}
        return files.save(change)
    if a.op == "schema":
        return {"file": KEY, "paths": "dot-separated keys and zero-based indices",
                "set": "key jsonValue", "patch": "stdin dictionary mapping paths to JSON values",
                "assemblies": "sites[0..2].form selects a biome model family, variant selects its silhouette",
                "ornament": {"kind": EXTRAS, "x": "signed metres from centre", "z": "longitudinal metres",
                             "size": "scale", "turn": "radians"},
                "sky": TYPES, "surface": SURFACES, "finishes": GLAZES}
    change = files.read(KEY)
    if a.expect and change["revision"] != a.expect:
        raise ValueError("Revision changed. Read the current file first.")
    data = parse(change["value"])
    if a.op == "get":
        return {"revision": change["revision"], "value": field(data, a.key)}
    if a.op == "audit":
        return audit(data, a.region, a.short)
    edits = {a.key: json.loads(a.value if a.value is not None else sys.stdin.read())} if a.op == "set" else json.load(sys.stdin)
    require(type(edits) is dict and edits, "patch")
    for key, value in edits.items():
        field(data, key, True, value)
    change["value"] = encode(data)
    assembly = any(not k.startswith("regions.") or ".sites" in k or ".course" in k or k.count(".") < 2 for k in edits)
    if assembly:
        stats = audit(data, None, True)
        require(stats["ok"], stats["errors"][:3])
    return {"valid": True, "changed": list(edits), "revision": change["revision"]} if a.dry_run else files.save(change)


def cli(args):
    try:
        result = main(args)
    except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError, scene_data.StaleEdit) as err:
        print(json.dumps({"ok": False, "error": str(err)}))
        raise SystemExit(1)
    print(json.dumps(result, ensure_ascii=True, separators=(",", ":")))
    if result.get("ok") is False:
        raise SystemExit(1)
