"""Bake the game's own dry maple and alder leaf blades for its 3D meshes."""
from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).parent
SIZE = 224
rng = random.Random(570127)
noise = np.random.default_rng(81544)
maples = Image.open(ROOT / "leaves.webp").convert("RGBA")
atlas = Image.new("RGBA", (2 * SIZE, 2 * SIZE))
y, x = np.mgrid[:SIZE, :SIZE]


def maple(slot, source, broken):
    original = maples.crop((128*source, 0, 128*(source+1), 128)).resize((SIZE-20, SIZE-20), Image.Resampling.LANCZOS)
    leaf = Image.new("RGBA", (SIZE, SIZE))
    leaf.alpha_composite(original, (10, 10))
    mask = leaf.getchannel("A")
    damage = ImageDraw.Draw(mask)
    if broken:
        damage.polygon([(43,99),(72,109),(61,115),(69,123),(29,128)],fill=0)
        damage.polygon([(160,57),(149,78),(162,69),(176,60)],fill=0)
        damage.polygon([(147,149),(152,135),(158,139),(164,152)],fill=0)
    rgb=np.asarray(leaf.convert("RGB")).astype(float)
    # Areas with failed leaf tissue are matte brown, while their intact veins stay warm.
    bloom=np.zeros((SIZE,SIZE))
    for _ in range(33):
        px,py=rng.uniform(20,204),rng.uniform(18,191)
        rx,ry=rng.uniform(3.2,13),rng.uniform(2.4,11)
        bloom+=rng.uniform(.06,.22)*np.exp(-(((x-px)/rx)**2+((y-py)/ry)**2))
    t=np.minimum(.43,bloom)[:,:,None]
    colored=rgb*(1-t)+np.array([78,58,39])*t
    colored*=np.array([.88,1.00,1.11]) if slot==0 else np.array([.91,.91,1.02])
    result=Image.fromarray(colored.clip(0,255).astype('uint8'),'RGB').convert('RGBA')
    result.putalpha(mask)
    return result


def alder(narrow):
    mask=Image.new("L",(SIZE,SIZE)); md=ImageDraw.Draw(mask)
    spine=lambda t: SIZE*(.50+.041*math.sin(math.pi*t+.26)+.052*(t-.46))
    height=174
    outline=[]
    for side in (-1,1):
        half=[]
        for i in range(65):
            t=i/64;py=16+t*height
            radius=(46 if narrow else 70)*math.sin(math.pi*t)**.86*(.74+.39*t)
            tooth=3.0*math.sin(math.pi*t)*(1 if i%2 else -.65)
            radius+=tooth*(.52+.49*math.sin(t*7+side)**2)
            half.append((spine(t)+side*radius*(1+side*.07*math.sin(5.1*t+.5)),py))
        outline+=half if side==-1 else reversed(half)
    md.polygon(outline,fill=255)
    md.line([(spine(.99),187),(spine(1)+2,198),(spine(1)-1,212)],fill=255,width=3)
    if narrow:
        md.polygon([(148,127),(132,132),(142,137),(159,143)],fill=0)
        md.polygon([(76,87),(87,82),(74,87),(69,101)],fill=0)
    pigment=(151,112,54) if not narrow else (126,79,42)
    mottled=4.5*np.sin(x*.063+y*.104)+4*np.cos(x*.139-y*.012)+noise.normal(0,3.8,(SIZE,SIZE))
    t=np.clip((y-16)/height,0,1)
    mid=SIZE*(.50+.041*np.sin(math.pi*t+.26)+.052*(t-.46))
    bend=9*np.tanh((mid-x)*.12)+7*np.cos((x-mid)*.045+2*t)
    stain=np.zeros((SIZE,SIZE))
    for _ in range(26):
        cx,cy=rng.uniform(33,192),rng.uniform(20,182)
        sigma=rng.uniform(2,12)
        stain+=rng.uniform(3,24)*np.exp(-((x-cx)**2+(y-cy)**2)/(sigma*sigma))
    edge=(np.asarray(mask,dtype=float)-np.asarray(mask.filter(ImageFilter.MinFilter(9)),dtype=float))/255
    value=mottled+bend-stain-edge*13
    rgb=np.array(pigment)+value[:,:,None]*np.array([1.0,.79,.53])
    surface=Image.fromarray(rgb.clip(0,255).astype('uint8'),'RGB')
    layer=Image.new('RGBA',(SIZE,SIZE));ld=ImageDraw.Draw(layer)
    warm=(208,166,96,177) if not narrow else (184,139,84,151)
    for side in [-1,1]:
        for j in range(8):
            t=.23+j*.091+side*.012;cx,cy=spine(t),16+height*t
            span=(40 if narrow else 61)*math.sin(math.pi*t)**.83
            ex=cx+side*span;ey=cy-19-8*math.sin(t*math.pi)
            curve=[(cx+side*span*f,cy+(ey-cy)*f-4*math.sin(math.pi*f)) for f in np.linspace(0,1,18)]
            ld.line([(px+1,py+.7) for px,py in curve],fill=(77,55,33,117),width=2)
            ld.line(curve,fill=warm,width=1)
            for k in (4,8,12,15):
                px,py=curve[k]
                ld.line([(px,py),(px+side*span*.10,py-5),(px+side*span*.15,py-10)],
                    fill=(195,146,83,104),width=1)
    pts=[(spine(i/35),16+height*i/35) for i in range(36)]
    ld.line([(px+1.6,py) for px,py in pts],fill=(82,57,38,154),width=3)
    ld.line(pts,fill=warm,width=2)
    result=Image.alpha_composite(surface.convert('RGBA'),layer)
    result.putalpha(mask)
    return result


for i,blade in enumerate((maple(0,1,False), maple(1,4,True), alder(False), alder(True))):
    atlas.alpha_composite(blade,((i%2)*SIZE,(i//2)*SIZE))
atlas.save(ROOT/'spatial-leaves.webp',quality=89,alpha_quality=94,method=6)
print("Fallen-leaf albedo",atlas.size,(ROOT/'spatial-leaves.webp').stat().st_size)
