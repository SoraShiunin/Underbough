"""Bake six dry maple leaves and a loose drift. All contours and pigments are original."""
from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).parent
rng = random.Random(2179)
pixels = np.random.default_rng(864)
# Outline of half a bigleaf maple blade, from the petiole across the side lobes to its apex.
side = [(51,98),(37,105),(34,101),(29,102),(28,98),(19,100),(25,90),
        (16,89),(19,84),(10,81),(13,77),(4,74),(20,69),(21,65),(32,64),
        (30,55),(24,49),(26,45),(21,38),(33,40),(35,37),(30,28),
        (44,37),(46,34),(52,43),(57,33),(54,26),(59,23),(57,17),(64,3)]
colors=[(169,91,43),(153,80,40),(203,130,54),(178,110,47),(190,99,42),(137,85,41)]
pieces=[]
atlas=Image.new('RGBA',(768,1280))
yy,xx=np.mgrid[:128,:128]
for k,base in enumerate(colors):
    leaf=Image.new('RGBA',(128,128))
    pts=[(x+rng.uniform(-1.6,1.6), y+rng.uniform(-2,2)) for x,y in side]
    pts+= [(128-x+rng.uniform(-2,2), y+rng.uniform(-2.2,2.2)) for x,y in reversed(side[:-1])]
    mask=Image.new('L',(128,128)); m=ImageDraw.Draw(mask)
    m.polygon(pts,fill=255)
    m.line([(64,91),(65,108),(61+k*.6,123)], fill=255,width=2)
    variation=pixels.normal(0,5,(128,128))+5*np.sin(xx*.14+yy*.075+k)+4*np.cos(yy*.16)+9*np.tanh((64-xx)*.55)
    col=np.array(base)[None,None,:]+variation[:,:,None]*np.array([.92,.75,.50])
    leaf=Image.fromarray(np.uint8(np.clip(col,0,255)),'RGB').convert('RGBA')
    draw=ImageDraw.Draw(leaf,'RGBA')
    for _ in range(165):
        x,y=rng.uniform(3,126),rng.uniform(4,111);r=rng.uniform(.25,1.3)
        draw.ellipse((x-r,y-r,x+r,y+r),fill=(83,54,34,rng.randrange(18,65)))
    for sx,sy,ex,ey in [(64,94,64,5),(64,92,28,32),(64,90,4,73),(64,93,22,97),(65,94,100,29),(65,90,122,73),(65,93,108,96)]:
        curve=[]
        for i in range(20):
            t=i/19;curve.append((sx+(ex-sx)*t+2*math.sin(math.pi*t),sy+(ey-sy)*t))
        draw.line(curve,fill=(227,165,83,147),width=1)
        for i in range(4,16,3):
            x,y=curve[i];u=1 if ex>sx else -1
            draw.line([(x,y),(x+8*u,y-9),(x+11*u,y-14)],fill=(94,61,34,88),width=1)
    leaf.putalpha(mask)
    pieces.append(leaf);atlas.alpha_composite(leaf,(k*128,0))

patch=Image.new('RGBA',(768,512))
for i in range(157):
    # Feathered margins with overlapping curls near the sheltered bank.
    t=rng.random()*math.tau;rho=math.sqrt(rng.random())*(.63 if i>105 else 1)
    cx=int(383+rho*328*math.cos(t));cy=int(255+rho*203*math.sin(t)+12*math.sin(cx*.023))
    size=rng.randint(44,91);piece=pieces[i%6].resize((size,int(size*rng.uniform(.64,1.02))),Image.Resampling.LANCZOS)
    piece=piece.rotate(rng.uniform(0,360),resample=Image.Resampling.BICUBIC,expand=True)
    shade=Image.new('RGBA',piece.size,(34,24,17,0));shade.putalpha(piece.getchannel('A').filter(ImageFilter.GaussianBlur(2.4)).point(lambda n:int(n*.44)))
    patch.alpha_composite(shade,(cx-piece.width//2+2,cy-piece.height//2+3))
    patch.alpha_composite(piece,(cx-piece.width//2,cy-piece.height//2))
atlas.alpha_composite(patch,(0,128))
# A continuous, irregular deposit accumulates at the trunk's outside rim.
# Wrap leaves over both ends of the strip so the world-space mapping can tile.
bank=Image.new('RGBA',(768,640))
for layer,count in enumerate((280,250,115)):
    for i in range(count):
        cy=rng.randrange(640)
        density=.51+.12*math.sin(math.tau*cy/640)+.06*math.sin(3*math.tau*cy/640+.8)
        cx=int(768*(density + rng.gauss(0,.15 if layer==0 else .13)))
        size=rng.randint(40,74) if layer<2 else rng.randint(55,89)
        tip=pieces[rng.randrange(len(pieces))].resize((size,int(size*rng.uniform(.53,.98))),Image.Resampling.LANCZOS)
        tip=tip.rotate(rng.uniform(-170,170),Image.Resampling.BICUBIC,expand=True)
        tint=(.60+rng.random()*.22) if layer==0 else (.86+rng.random()*.34)
        rgb=tip.convert('RGB').point(lambda n: min(255,round(n*tint)))
        rgb.putalpha(tip.getchannel('A'));tip=rgb
        shade=Image.new('RGBA',tip.size,(28,21,13,0))
        shade.putalpha(tip.getchannel('A').filter(ImageFilter.GaussianBlur(2)).point(lambda n:int(n*.55)))
        for yy in (cy-640,cy,cy+640):
            if yy+tip.height//2<0 or yy-tip.height//2>=640: continue
            left,top=cx-tip.width//2, yy-tip.height//2
            bank.alpha_composite(shade,(left+3,top+5))
            bank.alpha_composite(tip,(left,top))
atlas.alpha_composite(bank,(0,640))
atlas.save(ROOT/'leaves.webp',quality=90,method=6)

