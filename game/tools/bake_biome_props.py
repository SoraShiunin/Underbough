"""First-party, deterministic biome prop authoring and Blender → Underbough bake.

Rebuild browser pack:
  blender -b --factory-startup --python-exit-code 1 --python tools/bake_biome_props.py
Optional handoff: append -- --blend /tmp/underbough-biome-props.blend
Optional artwork QA: append -- --preview /tmp/underbough-biome-props.png
Bake edited board: append -- --from-blend /tmp/underbough-biome-props.blend

Nothing is downloaded. The bundle will work without Blender or a remote server.
Z is up in the editable scene; export rotates -90° about X for the game.
"""
from pathlib import Path
import argparse
import hashlib
import json
import math
import sys
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
TAU = math.tau
Q = 4096
BUDGETS = {"seaFan": (80, 155, 256), "kelp": (80, 155, 256),
           "cactus": (80, 155, 256), "sandstone": (80, 155, 256),
           "reefArch": (80, 155, 256)}
RGBA = lambda c: (*c, 1)
LERP = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b))
TINT = lambda c, w: tuple(min(1., max(0., x * w)) for x in c)


class Sculpture:
    """Topology, scene material colors, and deterministic manual LODs."""

    def __init__(self):
        self.v, self.f, self.c = [], [], []

    def node(self, p, color):
        self.v.append(tuple(p))
        self.c.append(color)
        return len(self.v) - 1

    def tube(self, path, radii, sides, pigment, phase=.0, folds=.0):
        loops = []
        paths = [Vector(p) for p in path]
        for j, p in enumerate(paths):
            axis = (paths[min(j + 1, len(paths) - 1)] - paths[max(j - 1, 0)]).normalized()
            across = (Vector((0., 0., 1.)) if abs(axis.z) < .7 else Vector((.0, 1., .0))).cross(axis).normalized()
            aft = axis.cross(across)
            ring = []
            for i in range(sides):
                th = TAU * i / sides + phase
                fib = 1 + folds * (.66 * math.cos(2 * th + j * .25) + .34 * math.sin(3 * th - j * .52))
                q = p + radii[j] * fib * (math.cos(th) * across + math.sin(th) * aft)
                ring.append(self.node(q, pigment(j, i, th, q)))
            loops.append(ring)
        self.rings(loops)

    def rings(self, loops):
        n = len(loops[0])
        for a,b in zip(loops, loops[1:]):
            for i in range(n):
                j=(i+1)%n
                self.f.append((a[i],a[j],b[j],b[i]))
        self.f.extend((tuple(reversed(loops[0])),tuple(loops[-1])))

    def rock(self, origin, radii, steps, phase, colors, n):
        """Along tilted sediment planes, not uniformly scaled round stones."""
        ox,oy,oz=origin
        rx,ry,h=radii
        loops=[]
        for j,(z,stretch,shift) in enumerate(steps):
            ring=[]
            for i in range(n):
                a=TAU*i/n
                ky=.89+.11*math.sin(3*a+phase)+.09*math.cos(5*a+phase*1.1)
                x=ox+rx*(stretch*math.cos(a)*ky+shift)
                y=oy+ry*(stretch*math.sin(a)*ky+.18*shift)
                p=(x,y,oz+h*(z+(.036*math.sin(a+phase)+.019*math.sin(3*a-phase))*(.45+.55*stretch)))
                color=TINT(colors[j],.87+.13*math.cos(a+.5*phase)+.12*math.sin(a*3+phase+j*.7))
                ring.append(self.node(p,color))
            loops.append(ring)
        self.rings(loops)

    def blade(self, shape, width, n, shade, curl):
        """A twisted, corrugated three-rail kelp blade, tapering to both tips."""
        rows=[]
        for i in range(n+1):
            t=i/n
            p=Vector(shape(t))
            ramp=(.05+.95*math.sin(t*math.pi)**.72)*(1-.24*t)
            nrm=Vector((math.cos(curl+2.6*t),math.sin(curl+2.6*t),.30*math.sin(3.2*t+curl))).normalized()
            tip=(.02+.98*t**.85)
            def edge(j):
                asym=1+.12*math.sin(17*t+curl+.8*j)
                e=p+nrm*(j*width*ramp*asym)
                e.y+=width*ramp*.22*(1-abs(j))
                value=.72+.32*tip+.17*(not j)+.08*math.sin(t*11+curl)
                return self.node(e,TINT(shade,value))
            rows.append([edge(j) for j in (-1,0,1)])
        for a,b in zip(rows,rows[1:]):
            self.f.extend(((a[0],a[1],b[1],b[0]),(a[1],a[2],b[2],b[1])))


def seafan(lod):
    s=Sculpture()
    base=(.27,.096,.083); coral=(.625,.249,.169); tip=(.82,.48,.305)
    stem=[(0,0,.052),(.017,.013,.26),(.075,.035,.49),(.058,.016,.69),(.158,.008,.91),(.232,-.014,1.015)]
    steps=((0,1,3,5),(0,1,2,4,5),(0,1,2,3,4,5))[lod]
    rad=(.080,.069,.055,.041,.025,.014)
    def shade(t):
        def fn(j,i,a,p):
            t2=max(0.,min(1.,p.z))
            return TINT(LERP(base,LERP(coral,tip,t),min(1,.54+.42*t2)),.89+.10*math.cos(a+.3)+.19*t2)
        return fn
    s.tube([stem[i] for i in steps],[rad[i] for i in steps],4 if lod else 3,shade(.15),phase=.18,folds=.13)
    # Forks bow in separate and uneven planes. The four primary branches
    # keep the fan outline when the shorter twigs are removed in the distance.
    branches=[
        ((.02,.04,.30),(-.28,.071,.51),(-.455,.08,.72)),
        ((.063,.03,.45),(.34,-.063,.59),(.476,-.071,.81)),
        ((.077,.018,.61),(-.20,-.041,.71),(-.385,-.082,.946)),
        ((.125,.032,.77),(.232,.105,.87),(.415,.122,.999)),
        ((.022,.03,.40),(-.12,.14,.52),(-.22,.169,.655))]
    for j,(a,b,c) in enumerate(branches[:5 if lod==2 else 4]):
        s.tube([a,b,c] if lod else [a,c],[.037,.023,.009] if lod else [.039,.010],3,shade(.43+j*.085),phase=.21*j)
        n=(3 if j<4 else 2) if lod==2 else int(lod==1 and j>1)
        for k in range(n):
            x,y,z=LERP(b,c,(.16,.65,.41)[k])
            end=(x+(c[0]-b[0])*(.55-.155*k),y+(-1)**k*(.082+.014*j),z+.12-.032*k)
            # Three crooked, mostly axial branches plus a few finer tips.
            # The shortest ribs never appear in far or mid cells.
            s.tube([(x,y,z),end],[.018-.0025*k,.0065-.0009*k],3,shade(.69+.08*k))
    s.rock((.008,0,-.015),(.15,.128,.16),[(0,1,0),(.42,.91,.06),(.66,.36,.15)],.9,
           [(.155,.178,.192),(.298,.326,.294),(.384,.367,.308)],4 if lod==2 else 3)
    return s


def kelp(lod):
    s=Sculpture()
    gold=(.399,.404,.119); green=(.191,.296,.113); stem=(.253,.269,.086)
    s.tube([(0,0,-.022),(.028,-.02,.16),(.056,.026,.29)],[.071,.055,.022],4 if lod else 3,
           lambda j,i,a,p:TINT(stem,.74+j*.13+.11*math.sin(a)),phase=.4)
    blades = [
        ((-.31,.045),.840,.139,.41),
        ((.328,.115),.750,.145,1.49),
        ((.171,-.165),1.015,.15,2.52),
        ((-.226,-.185),.655,.134,3.54),
        ((.281,.165),.518,.117,4.76),
        ((-.05,.218),.647,.11,5.63)]
    for i,((x,y),top,w,phase) in enumerate(blades[:(3,5,6)[lod]]):
        def shape(t):
            k=t**1.19
            return (.018+x*k+.075*math.sin(t*5+phase)*t,
                    y*k+.092*math.sin(t*7.7+phase)*t,
                    .11+(top-.11)*math.sin(t*1.70))
        s.blade(shape,w,(3,6,8)[lod],LERP(green,gold,(i*7%11)/11),phase)
    # A shallow holdfast, low enough to disappear into the stony seabed.
    s.rock((0,0,-.035),(.138,.126,.136),[(0,1,0),(.71,.81,.02),(.88,.29,.12)],.19,
           [(.149,.124,.088),(.265,.253,.117),(.315,.272,.118)],3 if lod<2 else 4)
    return s


def cactus(lod):
    s=Sculpture()
    cactus_green=(.244,.385,.243)
    def rib(n,offset=0):
        def fn(j,i,a,p):
            # Thin lighter ribs, with subtle faded flecks baked into their hue
            # rather than dense white needles that flicker in distant cells.
            r=.87 + .12*math.cos(i*TAU*(n//2)/n + offset) + .12*max(0.,min(1.0,p.z))
            ochre=(.322,.386,.216)
            return TINT(LERP(cactus_green,ochre,.24+.17*math.sin(p.z*18+i*.9)),r)
        return fn
    main=[(0,.01,-.015),(.02,.012,.22),(.021,.017,.56),(.08,.028,.88),(.102,.035,.965),(.112,.04,1.012)]
    er=(.119,.135,.134,.116,.084,.023)
    ids=((0,2,3,5),(0,2,3,4,5),(0,1,2,3,4,5))[lod]
    n=(5,7,10)[lod]
    s.tube([main[i] for i in ids],[er[i] for i in ids],n,rib(n),phase=.10,folds=.10)
    arms=[
        ([(.01,0,.31),(-.156,-.02,.38),(-.266,-.02,.49),(-.29,-.001,.66),(-.276,.004,.72)],(.092,.091,.081,.063,.024)),
        ([(.012,.03,.53),(.13,.078,.565),(.233,.115,.643),(.296,.128,.788),(.305,.14,.815)],(.078,.08,.068,.052,.022))]
    ids=((0,2,4),(0,1,3,4),(0,1,2,3,4))[lod]
    n=(3,4,5)[lod]
    for j,(path,radii) in enumerate(arms):
        s.tube([path[i] for i in ids],[radii[i] for i in ids],n,rib(n,j*.3),phase=.14+.25*j,folds=.13)
    return s


def sandstone(lod):
    s=Sculpture()
    sand=(.619,.406,.258); rust=(.485,.262,.160); smoke=(.361,.215,.125); pale=(.725,.534,.369)
    geom=[(0,1.0,.045),(.172,1.01,0),(.335,.89,-.065),(.463,.84,-.09),(.60,.86,-.11),
          (.698,.81,-.15),(.81,.77,-.172),(.942,.64,-.14),(1.,.51,-.14)]
    palette=[smoke,rust,sand,smoke,rust,pale,sand,rust,pale]
    ids=((0,2,6,8),(0,1,2,4,5,6,8),tuple(range(9)))[lod]
    s.rock((-.018,0,.0),(.542,.350,.61),[geom[i] for i in ids],.491,
           [palette[i] for i in ids],(5,7,9)[lod])
    # Detached flakes occupy a stable talus footprint; only the secondary
    # fragment and finer ledges disappear from cheaper versions.
    if lod:
        s.rock((.37,-.25,-.016),(.145,.118,.15),[(0,1,0),(.59,.92,-.10),(.95,.49,-.22)],1.2,[smoke,rust,sand],4)
    if lod==2:
        s.rock((-.53,.205,-.015),(.133,.086,.101),[(0,.94,0),(.68,.77,.1),(.98,.48,.21)],1.3,[rust,sand,pale],4)
    return s


def reef_arch(lod):
    """Undercut limestone with a tidal notch and staggered plates of coral."""
    s = Sculpture()
    # Traverse the rock from one foot to the other. Each section pairs the
    # exposed spine with the eroded lip of the opening, then gives it depth.
    # The base contacts and crown are retained even on the eight-ring proxy.
    #      outer x,z     inside x,z   half depth, offset
    profiles = [
        (-1.00, .00,   -.40, .00,   .37,  .00),
        (-.93,  .27,   -.48, .22,   .32,  .01),
        (-.84,  .42,   -.46, .38,   .27,  .04),
        (-.90,  .61,   -.40, .48,   .30,  .02),
        (-.68,  .91,   -.31, .56,   .29, -.02),
        (-.49,  .94,   -.23, .67,   .25, -.04),
        (-.41, 1.06,   -.10, .70,   .24, -.03),
        (-.11, 1.02,    .04, .76,   .24,  .03),
        ( .15,  .96,    .18, .71,   .215, .06),
        ( .38,  .96,    .31, .61,   .26,  .04),
        ( .65,  .78,    .42, .57,   .29,  .00),
        ( .73,  .62,    .51, .38,   .235,-.03),
        ( .94,  .39,    .54, .24,   .31,  .01),
        (1.00,  .00,    .46, .00,   .34,  .03),
    ]
    steps = ((0, 3, 4, 6, 8, 10, 12, 13),
             (0, 1, 3, 4, 6, 7, 8, 10, 11, 12, 13), range(14))[lod]
    chalk, marl, cave = (.86,.747,.505), (.55,.595,.48), (.146,.26,.27)
    # Outer ledge, front bevels, undercut, and the back wall. The common
    # extreme points give every tier the same local box and ground pivot.
    section = [(0,.64,chalk), (0,-.55,chalk), (.18,-.93,marl),
               (.57,-1,marl), (1,-.60,cave), (1,.56,cave), (.40,1,marl)]
    rails = ((0,1,4,5), (0,1,3,4,5,6), range(7))[lod]
    rings = []
    for j in steps:
        ox, oz, ix, iz, depth, offset = profiles[j]
        ring = []
        for k in rails:
            t, d, pigment = section[k]
            if not lod:
                d = 1 if d > 0 else -1
            if 0 < t < 1:
                t += .088*math.sin(3.71*j+1.91*k)
            x, z = LERP((ox,oz), (ix,iz), t)
            p = (x, offset+depth*d, z)
            # Blue-green staining at the base, chalk at the water-worn edge.
            value = .93+.12*math.sin(j*2.35+k*.84)+.045*math.cos(j*4.6)
            tone = LERP(cave, pigment, min(1.,.12+z*1.14))
            ring.append(s.node(p, TINT(tone, value)))
        rings.append(ring)
    s.rings(rings)
    # Fan-shaped shelves grow out of the sunward face. Dark narrow stems
    # flare to a warm rim. Keep the highest shelf in the middle tier.
    plates = [(-.55,-.227,.836,.252,.157,.075,.4),
              (-.71,-.215,.705,.177,.142,.052,1.3),
              ( .56,-.222,.592,.218,.153,.064,2.1)]
    for x,y,z,rx,ry,h,phase in plates[:(0,1,3)[lod]]:
        first = len(s.v)
        s.rock((x,y,z),(rx,ry,h),[(0,.48,0),(1,1,-.06)],phase,
               [(.65,.105,.044),(1.,.38,.13)],6)
        # Tip the discs out towards the light and vary their growing edges.
        for i in range(first,len(s.v)):
            u,v,w = s.v[i]
            s.v[i] = (u,v,w+.38*(v-y)+.065*math.sin(phase*3)*(u-x))
            if i>=first+6:
                s.c[i] = LERP(s.c[i],(1.,.63,.32),.25+.23*math.sin(i*2.7))
    return s


def make_object(key,lod,design):
    name=f"{key}_LOD{lod}"
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(design.v,[],design.f)
    if mesh.validate(verbose=False):
        raise ValueError(f"{name}: source mesh required repair")
    mesh.update()
    attr=mesh.color_attributes.new(name="BiomeColor",type='FLOAT_COLOR',domain='POINT')
    for cell,color in zip(attr.data,design.c):
        cell.color=RGBA(color)
    mesh.color_attributes.active_color=attr
    obj=bpy.data.objects.new(name,mesh)
    mat=bpy.data.materials.get(key)
    if mat is None:
        mat=bpy.data.materials.new(name=key)
        mat.use_nodes=True
        nodes=mat.node_tree.nodes
        ns=nodes.new("ShaderNodeVertexColor")
        ns.layer_name="BiomeColor"
        shader=nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value=.82
        mat.node_tree.links.new(ns.outputs['Color'],shader.inputs['Base Color'])
    mesh.materials.append(mat)
    collection=bpy.data.collections.get(f"Underbough LOD {lod}")
    if collection is None:
        collection=bpy.data.collections.new(f"Underbough LOD {lod}")
        bpy.context.scene.collection.children.link(collection)
    collection.objects.link(obj)
    mesh.calc_loop_triangles()
    return obj


def oriented_points(obj, mesh):
    # Object translations are only layout on the board. Rotation, scale and
    # edits to real geometry are part of the authored model.
    transform=obj.matrix_basis.to_3x3()
    if not math.isfinite(transform.determinant()) or transform.determinant()<=1.e-9:
        raise ValueError(f"{obj.name}: apply non-mirrored, non-zero model scale")
    co=[]
    for v in mesh.vertices:
        q=transform @ v.co
        co.append((q.x,-q.y,q.z))
    if not co or not all(math.isfinite(x) for p in co for x in p):
        raise ValueError(f"{obj.name}: absent or non-finite vertices")
    return co


def anchor(co):
    bands=list(zip(*co))
    lo,hi=[min(a) for a in bands],[max(a) for a in bands]
    size=[b-a for a,b in zip(lo,hi)]
    if not all(.001<x<50 for x in size):
        raise ValueError("The widest Blender LOD must occupy a sensible 3D bounding box")
    return ([(lo[i]+hi[i])*.5 if i<2 else lo[i] for i in range(3)], size)


def export(obj, mesh, coords, extents, cap):
    attr=mesh.color_attributes.get('BiomeColor')
    if not attr or attr.domain!='POINT' or len(attr.data)!=len(coords):
        raise ValueError(f"{obj.name}: expected BiomeColor on all mesh vertices")
    center,size=extents
    pts,idx,normals=[],[],[]
    # Inverse transpose of the board rotation/scale followed by the
    # shared near-bounds normalization. Pack in the same Y-up frame as v.
    normal_matrix=obj.matrix_basis.to_3x3().inverted().transposed()
    for vertex in mesh.vertices:
        q=normal_matrix @ vertex.normal
        n=Vector((q.x*size[0],q.z*size[2],-q.y*size[1]))
        if not math.isfinite(n.length) or n.length<1.e-10:
            raise ValueError(f"{obj.name}: invalid vertex normal {vertex.index}")
        normals.extend(round(k*127) for k in n.normalized())
    for co,color in zip(coords,attr.data):
        c=color.color[:3]
        if not all(math.isfinite(k) for k in c):raise ValueError(f"{obj.name}: non-finite color")
        xyz=[round((q-center[i])/size[i]*Q) for i,q in enumerate(co)]
        if abs(xyz[0])>Q*.52 or abs(xyz[1])>Q*.52 or not -Q*.022<=xyz[2]<=Q*1.022:
            raise ValueError(f"{obj.name}: Keep LOD bounds aligned to the near model")
        pts.extend([xyz[0],xyz[2],xyz[1],*[round(max(0,min(1,k))*255) for k in c]])
    mesh.calc_loop_triangles()
    for tri in mesh.loop_triangles:
        a,b,c=tri.vertices
        pa,pb,pc=[Vector(pts[i*6:i*6+3]) for i in (a,b,c)]
        if (pb-pa).cross(pc-pa).length_squared<1:
            raise ValueError(f"{obj.name}: a triangle collapsed when quantized")
        idx.extend((a,b,c))  # export rotates coordinates, preserving windings
    if not 0 < len(idx) // 3 <= cap:
        raise ValueError(f"{obj.name} has {len(idx)//3} faces; budget is {cap}")
    return {"v":pts,"f":idx,"n":normals}


def studio(objects, image):
    scene=bpy.context.scene
    scene.render.engine='BLENDER_WORKBENCH'
    scene.display.shading.light='STUDIO'
    scene.display.shading.studio_light='paint.sl'
    scene.display.shading.color_type='VERTEX'
    scene.display.shading.show_shadows=True
    scene.display.shading.show_cavity=True
    scene.display.shading.cavity_type='BOTH'
    scene.display.shading.show_specular_highlight=True
    scene.display.shading.background_type='WORLD'
    scene.world=scene.world or bpy.data.worlds.new("Asset studio")
    scene.world.color=(.04,.052,.06)
    scene.display.render_aa='16'
    scene.view_settings.view_transform='Standard'
    pitch=0.15
    for i,(key,group) in enumerate(objects.items()):
        for j,obj in enumerate(group):
            obj.location=((i-(len(objects)-1)/2)*1.90,(j-1)*1.65, (j-1)*pitch)
            obj.rotation_euler.z=-.31 if i<2 else .20
    cam=bpy.data.objects.new("Prop board camera",bpy.data.cameras.new("Prop board camera"))
    scene.collection.objects.link(cam); scene.camera=cam
    cam.location=(.08,-7.3,6.6)
    cam.rotation_euler=(Vector((0.,0.,.46))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO';cam.data.ortho_scale=2.05*len(objects)
    scene.render.resolution_x=1440;scene.render.resolution_y=905
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath=str(image)
    bpy.ops.render.render(write_still=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out",type=Path,default=ROOT/"src"/"blender-prop-pack.js")
    parser.add_argument("--blend",type=Path)
    parser.add_argument("--from-blend",type=Path)
    parser.add_argument("--preview",type=Path)
    args=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    objects={}
    signatures=[('seaFan',seafan),('kelp',kelp),('cactus',cactus),('sandstone',sandstone),
                ('reefArch',reef_arch)]
    if args.from_blend:
        bpy.ops.wm.open_mainfile(filepath=str(args.from_blend.resolve()),use_scripts=False)
        for key,_ in signatures:
            group=[bpy.data.objects.get(f"{key}_LOD{lod}") for lod in range(3)]
            if any(not obj or obj.type!='MESH' or obj.library for obj in group):
                raise ValueError(f"{key}: expected one local editable mesh object per LOD")
            objects[key]=group
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        for key,author in signatures:
            objects[key]=[make_object(key,lod,author(lod)) for lod in range(3)]
    result={"schema":1,"scale":Q,"parts":{}}
    deps=bpy.context.evaluated_depsgraph_get()
    for key,group in objects.items():
        evaluated=[obj.evaluated_get(deps) for obj in group]
        meshes=[obj.to_mesh(preserve_all_data_layers=True,depsgraph=deps) for obj in evaluated]
        try:
            coords=[oriented_points(obj,mesh) for obj,mesh in zip(group,meshes)]
            frame=anchor(coords[2])
            result["parts"][key]=[export(obj,mesh,co,frame,cap) for obj,mesh,co,cap in zip(group,meshes,coords,BUDGETS[key])]
        finally:
            for obj in evaluated:
                obj.to_mesh_clear()
    payload=json.dumps(result,separators=(',',':'),allow_nan=False)
    args.out.write_text('// Rebuild with Blender: tools/bake_biome_props.py. Do not edit the packed mesh bytes.\n'
                        + f'globalThis.UNDERBOUGH_BLENDER_PROPS={payload};\n',encoding='utf-8',newline='\n')
    print("Baked Underbough biome props in Blender",bpy.app.version_string,
          hashlib.sha256(args.out.read_bytes()).hexdigest(),args.out.stat().st_size)
    print({k:[len(lod['f'])//3 for lod in group] for k,group in result['parts'].items()})
    if args.blend:
        bpy.context.preferences.filepaths.save_version=0
        # Keep each asset editable, and spaced together as a modeling board.
        if not args.from_blend:
            for i,(key,group) in enumerate(objects.items()):
                for j,obj in enumerate(group): obj.location=(i*1.8,j*1.6,0)
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend))
    if args.preview:
        studio(objects,args.preview)


if __name__=="__main__":
    main()
