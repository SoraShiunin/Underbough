"""Bake four foliage cutouts for folded, world-oriented branch meshes (material 10).
Needle/frond forms are original. Photographic foliage is from the cleared existing forest leaves crop.
"""
from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT=Path(__file__).resolve().parent
CELL=320
atlas=Image.new("RGBA",(CELL*2,CELL*2))
leaves=Image.open(ROOT/"forest-leaves-source.webp").convert("RGBA")
baked=Image.open(ROOT/"forest-atlas.webp").convert("RGBA")


def tint(im, gain, mix):
    a=np.asarray(im,dtype=np.float32).copy()
    a[:,:,:3]=a[:,:,:3]*np.array(gain)[None,None,:]+np.array(mix)[None,None,:]
    return Image.fromarray(a.clip(0,255).astype(np.uint8))


def needle_twig(draw, start, end, breadth, light, rng):
    x,y=start; dx=end[0]-x; dy=end[1]-y
    length=max(1,math.hypot(dx,dy)); ux,uy=dx/length,dy/length
    nx,ny=-uy,ux
    bend=rng.uniform(-.11,.12)*length
    def point(t):
        curve=bend*math.sin(math.pi*t)
        return x+dx*t+nx*curve, y+dy*t+ny*curve
    draw.line([point(k/5) for k in range(6)],fill=(int(72*light),int(76*light),int(48*light),255),width=1)
    count=max(8,int(length*.71))
    for j in range(1,count):
        t=j/count;px,py=point(t)
        for sign in (-1,1):
            if rng.random()<.12:continue
            w=breadth*(.46+.56*math.sin(math.pi*t)**.7)*rng.uniform(.59,1.08)
            f=w*(.32+.46*rng.random())
            tone=light*(.67+.33*t)*rng.uniform(.83,1.21)
            rgb=tuple(min(244,int(v*tone)) for v in (85,117,64))+(255,)
            draw.line((px,py,px+nx*sign*w+ux*f,py+ny*sign*w+uy*f),fill=rgb,width=1)


def clustered_cedar(seed, spread):
    rng=random.Random(seed)
    im=Image.new("RGBA",(CELL,CELL));draw=ImageDraw.Draw(im)
    # Individual conifer limbs have woody spines and separate planes of needles.
    # Preserve open sky between groups even after several lobes intersect in the crown.
    if spread:
        root=(11,190)
        limbs=[((126,165),(307,113)),((91,178),(218,54)),
               ((116,170),(261,229)),((170,153),(283,67)),((91,180),(179,257))]
    else:
        root=(99,234)
        limbs=[((138,191),(295,111)),((145,186),(205,33)),
               ((109,195),(58,74)),((142,190),(259,230)),((115,190),(44,159)),
               ((150,190),(241,62))]
    for n,(hinge,tip) in enumerate(limbs):
        a,b=root,hinge
        draw.line((*a,*b,*tip),fill=(83,75,47,255),width=2)
        dx,dy=tip[0]-b[0],tip[1]-b[1]
        mag=math.hypot(dx,dy);ux,uy=dx/mag,dy/mag;nx,ny=-uy,ux
        shade=(.73+.11*n+.11*rng.random()) if tip[1]<155 else (.71+.17*rng.random())
        for j in range(2,17):
            t=j/18;side=1 if (j+n)%2 else -1
            base=(b[0]+dx*t,b[1]+dy*t)
            profile=.45+.61*math.sin(t*math.pi)**.72
            wid=profile*(20+16*rng.random())
            reach=wid*(.58+.39*rng.random())
            twig=(base[0]+nx*wid*side+ux*reach,base[1]+ny*wid*side+uy*reach)
            needle_twig(draw,base,twig,5.3+3*rng.random(),shade,rng)
            for k in range(1,4):
                t2=k*.19
                joint=(base[0]+(twig[0]-base[0])*t2,base[1]+(twig[1]-base[1])*t2)
                spur=wid*(.8-.12*k)*rng.uniform(.7,1.09)
                e=(joint[0]+ux*spur+nx*side*spur*.43,joint[1]+uy*spur+ny*side*spur*.43)
                needle_twig(draw,joint,e,4.1+rng.random()*2,shade*(.8+.28*rng.random()),rng)
    return im

def maple_mass():
    # Bigleaf maple bole cards used to contain 35 broad, overlapping photo
    # crops. At a grazing angle they collapsed into a single leafy shelf.
    # Skeletal twigs now carry separate drooping blades, with genuine exterior
    # negative space between fans even after atlas mipmapping.
    rng=random.Random(9251);im=Image.new("RGBA",(CELL,CELL));pen=ImageDraw.Draw(im)
    root=np.array([85.,240.])
    leaf_shape=[(0,0),(-.28,.07),(-.50,-.01),(-.44,.19),(-.74,.22),
                (-.59,.34),(-.90,.55),(-.49,.53),(-.52,.79),(-.26,.66),
                (-.15,.88),(0,1.20),(.16,.88),(.28,.65),(.55,.78),
                (.51,.54),(.87,.56),(.61,.36),(.76,.23),(.46,.19),
                (.51,-.01),(.27,.07)]
    def branch(a,b,width):
        pen.line((tuple(a),tuple(b)),fill=(75,78,51,255),width=width)
    def blade(p,forward,size,tone):
        length=max(.01,np.linalg.norm(forward));u=forward/length
        v=np.array([-u[1],u[0]])*size*rng.uniform(.66,.93)
        u=u*size
        tint=np.array([91.,112.,62.])*tone
        if rng.random()<.14:tint+=np.array([12,5,-2])
        def rgb(k):return tuple(np.clip(tint*k,0,255).astype('uint8'))+(255,)
        def point(a,b):return tuple(p+a*v+b*u)
        allpts=[point(a*rng.uniform(.96,1.04),b) for a,b in leaf_shape]
        pen.polygon(allpts,fill=rgb(1))
        ridge=point(.024,1.12)
        pen.polygon([point(0,0)]+allpts[1:12]+[ridge],fill=rgb(.86))
        pen.line([point(0,.01),point(.035,.67),ridge],fill=rgb(1.11),width=1)
        if size>16:
            for a,b in [(-.61,.50),(.56,.48),(-.38,.67)]:
                pen.line([point(0,b*.66),point(a,b)],fill=rgb(.94),width=1)
    for idx,tip in enumerate([(83,41),(159,28),(253,58),(294,130),(267,222),(132,267),(41,144)]):
        tip=np.array(tip,dtype=float);span=tip-root
        bend=np.array([-span[1],span[0]])*rng.uniform(-.14,.11)
        at=lambda t:root+t*span+4*t*(1-t)*bend
        branch(root,at(.4),3);branch(at(.4),at(.73),2);branch(at(.73),tip,1)
        unit=span/np.linalg.norm(span);perp=np.array([-unit[1],unit[0]])
        for k in range(2,8):
            t=k/8.;sign=1 if (k+idx)%2 else -1
            base=at(t)
            ray=unit*rng.uniform(.15,.80)+perp*sign*rng.uniform(.64,1.07)
            joint=base+ray*rng.uniform(8,18)
            shade=rng.uniform(.82,1.30)*(.86+.17*t)
            branch(base,joint,1)
            blade(joint,ray+rng.uniform(-.30,.30)*unit,rng.uniform(13,24),shade)
            if k in (3,5,7):
                branch(joint,joint+unit*7,1)
                blade(joint+unit*7,unit+perp*sign*.18,rng.uniform(11,17),shade*.95)
    return im


def fern_leaf():
    im=Image.new("RGBA",(CELL,CELL))
    frond=baked.crop((0,898,264,1084)).resize((295,231),Image.Resampling.LANCZOS)
    frond=tint(frond,(1.28,1.35,1.19),(8,12,4))
    im.alpha_composite(frond,(12,65))
    return im


for i,im in enumerate([clustered_cedar(733,False),maple_mass(),clustered_cedar(128,True),fern_leaf()]):
    # Keep a gutter around each cutout for bilinear sampling.
    thumb=im.crop(im.getbbox());thumb.thumbnail((CELL-10,CELL-10),Image.Resampling.LANCZOS)
    px=(CELL-thumb.width)//2;py=(CELL-thumb.height)//2
    atlas.alpha_composite(thumb,((i%2)*CELL+px,(i//2)*CELL+py))
atlas.save(ROOT/"spatial-foliage.webp","WEBP",quality=89,alpha_quality=94,method=6)
print("Spatial foliage atlas",atlas.size,(ROOT/"spatial-foliage.webp").stat().st_size)

