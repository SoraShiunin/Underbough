"""Convert supplied original GLB/GLTF/OBJ assets to the small offline mesh pack.

Run with Blender 4.3+:
  blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
    --python tools/pack_passage_meshes.py -- \
    --root /staging/root.glb --flower-a /staging/flower.glb \
    --out assets/hollow-passage/mesh-pack.json
"""
from array import array
import argparse
import json
import math
from pathlib import Path
import sys
import bpy

CAP = {"root": 360, "flowerA": 112, "flowerB": 112, "prop": 96}


def collapse(obj, kind, ratio=None):
    mod = obj.modifiers.new("Underbough offline processing", kind)
    if ratio is not None:
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)


def material_data(obj, number):
    mat = obj.material_slots[number].material if number < len(obj.material_slots) else None
    bsdf = next((node for node in mat.node_tree.nodes if node.type == "BSDF_PRINCIPLED"), None) if mat and mat.use_nodes else None
    socket = bsdf.inputs.get("Base Color") if bsdf else None
    node = socket.links[0].from_node if socket and socket.is_linked else None
    image = node.image if node and node.type == "TEX_IMAGE" else None
    if image and image.size[0] > 0 and image.size[1] > 0:
        w, h = image.size
        pixels = array("f", [0]) * (w * h * 4)
        image.pixels.foreach_get(pixels)
        return w, h, pixels, None
    color = tuple(socket.default_value[:3]) if socket else tuple(mat.diffuse_color[:3]) if mat else (.19,.14,.08)
    return 0, 0, None, tuple(max(0,n)**(1/2.2) for n in color)


def compact_trillium(obj, cap):
    """Collapse residual short edges of a geometry-only Meshy plant.

    Blender's normal decimator can stop at hundreds of tiny, legitimate
    folds on the petals. Preserve longer silhouette edges and the higher
    blossoms while welding those small overlaps in the actual supplied mesh.
    """
    vertices = [v.co.copy() for v in obj.data.vertices]
    faces = [tuple(p.vertices) for p in obj.data.polygons if len(p.vertices)==3 and p.area>1e-10]
    low, high = min(p.z for p in vertices),max(p.z for p in vertices)
    span = max(.001,high-low)
    while len(faces)>cap:
        edges = {}
        for i,j,k in faces:
            normal=(vertices[j]-vertices[i]).cross(vertices[k]-vertices[i])
            if normal.length_squared>1e-14: normal.normalize()
            for a,b in ((i,j),(i,k),(j,k)):
                edges.setdefault(tuple(sorted((a,b))),[]).append(normal)
        if not edges:
            raise ValueError("Flower simplification lost the source silhouette")
        def weight(item):
            (a,b), normals = item
            A,B=vertices[a],vertices[b]
            apex=max(0,(max(A.z,B.z)-low)/span)
            crease=1+(.75*(1-abs(normals[0].dot(normals[1]))) if len(normals)==2 else .6)
            return (A-B).length_squared*(1+apex*.85)*crease
        a,b=min(edges.items(),key=weight)[0]
        vertices[a]=(vertices[a]+vertices[b])*.5
        unique=set(); compact=[]
        for face in faces:
            f=tuple(a if x==b else x for x in face); s=tuple(sorted(f))
            if len(set(f))<3 or s in unique: continue
            unique.add(s);compact.append(f)
        faces=compact
    ids=sorted({i for face in faces for i in face}); mapping={old:new for new,old in enumerate(ids)}
    data=bpy.data.meshes.new("Underbough compact actual trillium")
    data.from_pydata([vertices[i] for i in ids],[],[[mapping[i] for i in f] for f in faces]);data.update()
    obj.data=data


def compile_mesh(path, max_faces, key):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    suffix = path.suffix.lower()
    if suffix in (".gltf", ".glb"):
        bpy.ops.import_scene.gltf(filepath=str(path), import_pack_images=True)
    elif suffix == ".obj":
        bpy.ops.wm.obj_import(filepath=str(path), forward_axis="NEGATIVE_Z", up_axis="Y")
    else:
        raise ValueError(f"{path.name}: use an original .glb, .gltf or .obj export")
    objects = [ob for ob in bpy.context.scene.objects if ob.type == "MESH" and ob.data.polygons]
    if not objects:
        raise ValueError(f"{path.name}: no polygon mesh")
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    collapse(obj, "TRIANGULATE")
    for _ in range(3):
        count = len(obj.data.polygons)
        if count <= max_faces:
            break
        collapse(obj, "DECIMATE", max(.0001, (max_faces - 1) / count))
    if key.startswith("flower") and not obj.material_slots and max_faces<len(obj.data.polygons)<=3200:
        compact_trillium(obj,max_faces)
    mesh = obj.data
    unpainted_trillium = key.startswith("flower") and not obj.material_slots
    if not (4 <= len(mesh.polygons) <= max_faces) or any(len(f.vertices) != 3 for f in mesh.polygons):
        raise ValueError(f"{path.name}: needs a cleaner source or simpler mesh to meet {max_faces} faces")
    world = [obj.matrix_world @ q.co for q in mesh.vertices]
    verts = [(v.x, v.z, -v.y) for v in world]  # engine: Y up, downhill +Z
    lo = [min(v[i] for v in verts) for i in range(3)]
    hi = [max(v[i] for v in verts) for i in range(3)]
    spans = [b - a for a, b in zip(lo, hi)]
    if not all(math.isfinite(x) and x >= .000001 for x in spans):
        raise ValueError(f"{path.name}: degenerate model extents")
    def remap(i):
        x, y, z = verts[i]
        return ((x - lo[0]) / spans[0] - .5, (y - lo[1]) / spans[1], (z - lo[2]) / spans[2] - .5)
    uv_layer = mesh.uv_layers.active
    v, f, cache, mp = [], [], {}, {}
    for face in mesh.polygons:
        if face.area < 1e-10:
            continue
        uv, ids = [], []
        for loop_index in face.loop_indices:
            x, y, z = remap(mesh.loops[loop_index].vertex_index)
            u, w = uv_layer.data[loop_index].uv if uv_layer else (x + .5, y)
            p = tuple(round(q, 4) for q in (x, y, z, max(-12, min(12, u)), max(-12, min(12, 1-w))))
            ids.append(cache.setdefault(p, len(v)))
            if ids[-1] == len(v):
                v.append(p)
            uv.append((u, w))
        if len(set(ids)) != 3:
            continue
        if face.material_index not in mp:
            mp[face.material_index] = material_data(obj, face.material_index)
        w,h,pixels,rgb = mp[face.material_index]
        if pixels:
            px = min(w-1, int((sum(p[0] for p in uv)/3 % 1) * w))
            py = min(h-1, int((sum(p[1] for p in uv)/3 % 1) * h))
            start = 4*(py*w+px)
            rgb = pixels[start:start+3]
        elif unpainted_trillium:
            # Geometry-only Meshy exports need an actual material design:
            # attach waxy pale petals to upper lobes and green to the leaves.
            # This is local material authorship, not generated texture credit.
            height = sum(v[i][1] for i in ids) / 3
            width = max(v[i][0] for i in ids) - min(v[i][0] for i in ids)
            depth = max(v[i][2] for i in ids) - min(v[i][2] for i in ids)
            bloom = max(0,min(1,(height-.64)*11))
            if max(width,depth)<.038 and height<.86: bloom*=.48
            green = (.17+.105*height,.30+.205*height,.09+.13*height)
            white = (.91,.89,.76) if face.index % 3 else (.83,.84,.71)
            rgb = tuple(a+(b-a)*bloom for a,b in zip(green,white))
        f.append([*ids, *[round(255*max(.028,min(.93,q))) for q in rgb]])
    if len(f) < 4:
        raise ValueError(f"{path.name}: too few nondegenerate faces")
    return {"v": v, "f": f}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path)
    parser.add_argument("--flower-a", dest="flowerA", type=Path)
    parser.add_argument("--flower-b", dest="flowerB", type=Path)
    parser.add_argument("--prop", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:])
    parts = {key: compile_mesh(p.resolve(strict=True), cap, key) for key, cap in CAP.items() if (p := getattr(args, key))}
    if not parts:
        raise ValueError("Provide at least one original mesh")
    blob = json.dumps({"schema":1,"parts":parts}, separators=(",", ":"), allow_nan=False)
    if len(blob)>99_999:
        raise ValueError("Source mesh budget exceeded")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(blob+"\n", encoding="utf-8")
    print("Triangle totals:", {k: len(v["f"]) for k,v in parts.items()})


if __name__ == "__main__":
    main()
