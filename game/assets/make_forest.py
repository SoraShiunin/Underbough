"""Bake original lit woodland sprites for the offline Underbough game."""
from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageDraw


HERE = Path(__file__).resolve().parent
ATLAS = Image.new("RGBA", (1440, 1420))
TREE_SIZE = (480, 896)
LEAVES = Image.open(HERE/'forest-leaves-source.webp').convert('RGBA')
BARK = np.asarray(Image.open(HERE/'forest-bark-source.webp').convert('RGB'),np.float32)
COLUMN = np.asarray(Image.open(HERE/'forest-column-source.webp').convert('RGB'),np.float32)


def noise(rng, width, height, coarse_x, coarse_y):
    mesh = Image.fromarray(rng.integers(0, 256, (coarse_y, coarse_x), dtype=np.uint8))
    return np.asarray(mesh.resize((width, height), Image.Resampling.BICUBIC), np.float32) / 127.5 - 1


def color(rgb, brightness=1):
    return tuple(int(np.clip(v * brightness, 0, 255)) for v in rgb) + (255,)


def bend_points(x, y, side, length, lift, sag):
    path = []
    for i in range(13):
        t = i / 12
        path.append((x + side * t * length, y + sag * math.sin(t * math.pi) - lift * t))
    return path


def bough(draw, rng, x, y, side, length, sunlight):
    lift = length * rng.uniform(.06, .23)
    sag = length * rng.uniform(.015, .104)
    path = bend_points(x, y, side, length, lift, sag)
    thickness = max(1.0, length * .024)
    edge = [(a, b + (1 - i / 12) * thickness) for i, (a, b) in enumerate(path)]
    draw.polygon(path + list(reversed(edge)), fill=color((57, 48, 34), sunlight))
    for k in range(int(length * .64)):
        t = rng.uniform(.14, .99)
        root_x = x + side * length * t
        root_y = y + sag * math.sin(math.pi * t) - lift * t
        twig = length ** .69 * rng.uniform(.23, .95) * (1.13 - .61 * t)
        tilt = rng.uniform(-.85, 1.1)
        if rng.random() < .18:
            twig *= -1
        end = (root_x + side * twig, root_y + twig * tilt)
        draw.line((root_x, root_y, *end), fill=color((48, 55, 33), sunlight), width=1)
        for j in range(8):
            f = rng.random()
            nx = root_x + (end[0] - root_x) * f
            ny = root_y + (end[1] - root_y) * f
            reach = (1 - f * .68) * rng.uniform(2, 6)
            shade = sunlight * rng.uniform(.7, 1.2) + (.24 if tilt < 0 and rng.random() < .5 else 0)
            draw.line((nx, ny, nx + side * reach, ny + rng.uniform(-1.2, 1.4) * reach),
                      fill=color((54, 74, 44), shade), width=1)


def photo_foliage(kind, w, h, light=1, flip=False):
    limits = {'under': (0,0,375,180), 'crown': (408,0,660,232), 'sprig':(404,264,591,496)}
    leaf = LEAVES.crop(limits[kind])
    if flip:
        leaf = leaf.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    leaf = leaf.resize((max(2,round(w)),max(2,round(h))),Image.Resampling.LANCZOS)
    px=np.array(leaf,dtype=np.float32)
    # Backlit photographs provide their own per-leaf illumination. Match the grove's cool shaded base.
    px[:,:,:3] *= np.array([.88,1.02,.92])*light
    return Image.fromarray(px.clip(0,255).astype(np.uint8))


def buttress(seed, center, start, end, spread, width, side, shade):
    # A bent, fluted ridge joining the cylindrical stem to radial shallow roots.
    w,h = TREE_SIZE
    rng=np.random.default_rng(seed)
    xx,yy=np.meshgrid(np.arange(w),np.arange(h))
    curve_y=start+(end-start)*(1-(1-np.linspace(0,1,135))**2.25)
    curve_x=center+side*spread*np.linspace(0,1,135)**1.39
    curve=np.stack((curve_x,curve_y),axis=1)
    distance=np.full((h,w),9999.0)
    closest=np.zeros((h,w),dtype=np.int16)
    # Evaluate only a compact neighborhood at each spline sample.
    for j,(cx,cy) in enumerate(curve):
        radius=width+4
        x1,x2=max(0,int(cx-radius)),min(w,int(cx+radius+2))
        y1,y2=max(0,int(cy-radius)),min(h,int(cy+radius+2))
        if x1>=x2 or y1>=y2: continue
        chunk=distance[y1:y2,x1:x2]
        d=(xx[y1:y2,x1:x2]-cx)**2+(yy[y1:y2,x1:x2]-cy)**2
        update=d<chunk
        np.copyto(chunk,d,where=update)
        view=closest[y1:y2,x1:x2];view[update]=j
    t=closest/(len(curve)-1)
    growth=np.sin(np.pi*t)**.54
    widths=1.+width*growth*(.62+.42*t)
    cx=curve_x[closest];cy=curve_y[closest]
    delta=np.gradient(curve,axis=0)[closest]
    dd=np.sqrt(delta[:,:,0]**2+delta[:,:,1]**2)
    cross=((xx-cx)*delta[:,:,1]-(yy-cy)*delta[:,:,0])/dd
    signed=np.clip(cross/widths, -1,1)
    radial=np.sqrt(np.clip(1-signed*signed,0,1))
    tx=np.clip((.46+.33*signed+.027*np.sin(t*8))*BARK.shape[1],0,BARK.shape[1]-1).astype(int)
    ty=np.clip((.1+.77*t)*BARK.shape[0],0,BARK.shape[0]-1).astype(int)
    sample=BARK[ty,tx]
    gray=sample @ np.array([.299,.587,.114],np.float32)
    soft=noise(rng,w,h,34,32);fine=noise(rng,w,h,180,120)
    fissure=np.sin((signed*.55+.5)*38+soft*2.7+t*8)
    ridge=np.maximum(0,(radial*.95-signed*.36))
    green=np.clip((t-.32)*1.8+soft*.78+fine*.40+.16*np.sin(signed*11)+.13*radial-.12,0,.95)
    lumen=shade*(.31+.78*ridge)
    colorfield=np.stack((52+gray*.72+fissure*9,37+gray*.51+fissure*6,
                          27+gray*.35+fissure*3),axis=2)*lumen[:,:,None]
    moss=np.stack((55+soft*19+fine*14,71+soft*22+fine*13,33+soft*12+fine*8),axis=2)*(.62+ridge*.63)[:,:,None]
    rgb=colorfield*(1-green[:,:,None]) + moss*green[:,:,None]
    alpha=np.clip(widths-np.sqrt(distance),0,1)*np.clip(t*7,0,1)*255
    return Image.fromarray(np.dstack((rgb,alpha)).clip(0,255).astype(np.uint8))


def needle_mass(image, rng, x, y, radius, depth, direction, light):
    """Groups of drooping sprays remain legible as a single irregular mass at distant sizes."""
    draw=ImageDraw.Draw(image)
    for k in range(24):
        span=radius*rng.uniform(.42,1.05)
        offset=rng.uniform(-.45,.38)
        side=direction if k%4 else -direction
        ox=x+direction*offset*radius;oy=y+rng.uniform(-.55,.50)*depth
        bough(draw,rng,ox,oy,side,span,light*rng.uniform(.58,1.27))
    for k in range(4):
        ww=radius*rng.uniform(.9,1.4); hh=depth*rng.uniform(1,1.6)
        spr=photo_foliage('crown' if k%2 else 'sprig',ww,hh,light*rng.uniform(.65,1.04),direction<0)
        image.alpha_composite(spr,(int(x+rng.uniform(-.45,.39)*radius-spr.width*.5),
                                   int(y+rng.uniform(-.55,.6)*depth-spr.height*.50)))


def scaffold(image, rng, root, side, reach, rise, depth, width, brightness, crown):
    """Old lateral wood turns upward, forks, and carries separate masses of needle sprays."""
    layer=ImageDraw.Draw(image)
    x,y=root
    # Keep terminal sprays clear of the atlas edge, including the upturned outer leader.
    room=(TREE_SIZE[0]-x if side>0 else x)-6
    reach=min(reach,room*.71)
    sag=rng.uniform(.016,.09)*reach
    wobble=rng.uniform(-.035,.035)*reach
    def point(t):
        curve=math.sin(t*math.pi)
        return (x+side*(reach*t+wobble*curve),y+depth*math.sin(math.pi*t)-rise*t*t+sag*math.sin(t*6))
    path=[point(i/24) for i in range(25)]
    # The reddish dorsal ridge and cool underside give the structural limb visible thickness.
    ridge=[]; underside=[]; lip=[]
    for i,(px,py) in enumerate(path):
        t=i/24
        half=width*(1-t)**.79+.28
        ridge.append((px,py-half*.46))
        lip.append((px,py+half*.02))
        underside.append((px,py+half*.78))
    layer.polygon(ridge+list(reversed(underside)),fill=color((52,44,32),brightness))
    layer.polygon(ridge+list(reversed(lip)),fill=color((98,75,47),brightness*.89))
    # Keep the inner wood visible. Needles on unequal outer forks give each crown openings.
    groups=rng.randint(3,5) if crown else rng.randint(2,3)
    for j in range(groups):
        t=.37+.54*((j+rng.uniform(.05,.70))/groups)
        ox,oy=point(t)
        fork=reach*rng.uniform(.18,.37)*(1-.26*t)
        rise_here=rng.uniform(-.17,.54)*fork
        if j==0 and not crown: rise_here*=.4
        fx,fy=ox+side*fork,oy-rise_here
        layer.line([(ox,oy),(ox+side*fork*.40,oy+1),(fx,fy)],
                   fill=color((71,58,39),brightness),width=max(1,int(width*(1-t)*.64)))
        for k in range(rng.randint(4,8)):
            f=rng.uniform(.35,1)
            px=ox+side*fork*f; py=oy-rise_here*f
            length=rng.uniform(.30,.75)*fork
            twigside=side if rng.random()<.78 else -side
            bough(layer,rng,px,py,twigside,length,brightness*rng.uniform(.67,1.08))
        for k in range(2 if crown else 1):
            ww=fork*rng.uniform(.65,1.15);hh=ww*rng.uniform(.63,.98)
            spr=photo_foliage('crown' if k else 'sprig',ww,hh,brightness*rng.uniform(.67,1.03),side<0)
            image.alpha_composite(spr,(int(fx-spr.width*.5),int(fy-spr.height*.28)))
    if crown:
        for i in range(3):
            px,py=point(.33+.30*i+rng.uniform(-.05,.05))
            radius=reach*rng.uniform(.19,.32)
            needle_mass(image,rng,px+side*radius*.2,py-2,radius,radius*.61,side,brightness)
    else:
        px,py=point(.88)
        needle_mass(image,rng,px,py,reach*.25,reach*.13,side,brightness*.8)
    # An old secondary leader holds its own steep plume, rather than a symmetric shelf.
    if crown and reach>89:
        sx,sy=point(.59+rng.random()*.24)
        shoot=reach*rng.uniform(.31,.53); drift=side*shoot*rng.uniform(-.09,.22)
        pts=[(sx,sy),(sx+drift*.5,sy-shoot*.62),(sx+drift,sy-shoot)]
        layer.line(pts,fill=color((70,58,42),brightness),width=max(1,int(width*.25)))
        for j in range(13):
            f=(j+.45)/13
            tx=sx+drift*f; ty=sy-shoot*f
            tw=rng.uniform(.20,.41)*shoot*(1-.83*f)
            bough(layer,rng,tx,ty,side if rng.random()<.68 else -side,tw,brightness*rng.uniform(.75,1.25))


def understory_limb(image, x, y, side, reach, lift, seed):
    """Cascading shaded sprays belonging to a single live limb beside the older wood."""
    rng=random.Random(seed)
    draw=ImageDraw.Draw(image)
    # A bent branch, two unequal fans, and a narrow opening between them keep the
    # silhouette legible. The upper faces receive broken glints from the forest clearing.
    def stem(t):
        return x+side*reach*t, y+lift*math.sin(math.pi*t)*.48-lift*t*t
    path=[stem(i/24) for i in range(25)]
    thick=reach*.032
    upper=[(a,b-thick*(1-i/24)**.6) for i,(a,b) in enumerate(path)]
    lower=[(a,b+thick*(1-i/24)) for i,(a,b) in enumerate(path)]
    draw.polygon(upper+lower[::-1],fill=color((52,48,36)))
    draw.line(upper,fill=color((90,81,53)),width=2)

    tipx,tipy=stem(.86)
    for k,t in enumerate((.47,.65,.87)):
        ax,ay=stem(t)
        dx=side*reach*(.27 if k==0 else .19 if k==1 else .09)
        dy=reach*(-.21 if k==0 else .21 if k==1 else -.07)
        draw.line([(ax,ay),(ax+dx*.42,ay+dy*.23),(ax+dx,ay+dy)],
                  fill=color((59,59,39)),width=max(1,int(thick*(1-t)*1.3)))
        # A dense photographed understory fan forms the shaded lower leaf layer.
        # Taper its cut edges into the smaller twig tips; no opaque rectangular crop.
        base=LEAVES.crop((112,64,286,163))
        bw=round(reach*(.58 if k==0 else .44 if k==1 else .27))
        bh=round(bw*(.56 if k==1 else .48))
        base=base.resize((bw,bh),Image.Resampling.LANCZOS)
        val=np.array(base,dtype=np.float32)
        yy,xx=np.mgrid[:bh,:bw]
        rx=(xx-bw*.50)/(bw*.49);ry=(yy-bh*.49)/(bh*.49)
        silhouette=np.clip((1-rx*rx-ry*ry)*4.8,0,1)
        val[:,:,3]=np.clip(val[:,:,3]*1.65,0,255)*silhouette
        val[:,:,:3] *= np.array([.81,1.02,.82])*(.82 if k==0 else .98)
        base=Image.fromarray(np.uint8(np.clip(val,0,255)))
        if side<0: base=base.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        base=base.rotate(side*(14 if k==0 else -22),Image.Resampling.BICUBIC,expand=True)
        tx=ax+dx;ty=ay+dy
        image.alpha_composite(base,(round(tx-base.width*.52),round(ty-base.height*.40)))
        # Mirroring and small rotations change the direction of growth. Each fan
        # uses actual transparent foliage, with smaller, brighter tips on its lit side.
        size=reach*(.42 if k==0 else .35 if k==1 else .26)
        kind='sprig' if k==1 else 'crown'
        leaves=photo_foliage(kind,size*1.23,size*(.76 if k==0 else .91),
                             (.62,.75,.93)[k],side<0)
        leaves=leaves.rotate(side*rng.uniform(-24,17),Image.Resampling.BICUBIC,expand=True)
        tx=ax+dx;ty=ay+dy
        image.alpha_composite(leaves,(round(tx-leaves.width*.5),round(ty-leaves.height*.39)))
    # Slender trailing twigs carry individual leaf groups rather than a solid mass.
    tips=photo_foliage('sprig',reach*.24,reach*.24,.88,side>0)
    image.alpha_composite(tips,(round(tipx-tips.width*.45),round(tipy-tips.height*.22)))


def redwood(seed, variant):
    w, h = TREE_SIZE
    rng = np.random.default_rng(seed)
    rand = random.Random(seed)
    yy, xx = np.mgrid[:h,:w]
    height = yy / h
    # The slender windward stem, the columnar mature tree, and the heavy scarred veteran
    # have different taper, lean, and buttress flare even with their crowns out of frame.
    lean=(-57,14,35)[variant]; girth=(35,51,70)[variant]; flared=(30,33,38)[variant]
    axis=w*.5+lean*(1-height)**1.75+(6,3,11)[variant]*np.sin(height*5.2+variant)+2*np.sin(yy*.027+variant)
    radius=2+girth*height**(.64,.48,.41)[variant]+flared*height**9+2.2*np.sin(height*12+2.6*variant)
    # Uneven flared roots at the bole, with tapering crown at the top.
    u = (xx-axis)/radius
    side = np.clip(u,-1,1)
    ring = np.sqrt(np.maximum(0, 1 - side**2))
    irregular = noise(rng,w,h,34,32)*1.9 + noise(rng,w,h,68,85)*.85
    silo = radius*(1-abs(u)) + irregular
    broad = noise(rng,w,h,17,8)
    fine = noise(rng,w,h,77,34)
    wisps = noise(rng,w,h,128,56)
    grooves_x = xx + broad*10 + 3.9*fine + np.sin(yy*.014+xx*.035)*3.1 + 4*np.sin(side*5+yy*.008)
    wide_fiber = np.sin(grooves_x*.27 + np.sin(grooves_x*.063)*1.3)
    rifts = (.5+.5*np.cos(grooves_x*.71+np.sin(grooves_x*.21)*.65))**4.6
    fiber = np.sin(grooves_x*2.7+fine)*3.4 + np.sin(grooves_x*1.29)*5
    incandescent = np.maximum(0, ring*.84-side*.52) * (.44+.24*np.sin(yy*.022+variant)+.24*broad)
    flame = np.maximum(0, np.cos(side*11+height*4+variant))*np.maximum(0,height-.68)*54
    light = 18*ring - 5*side + 8.6*wide_fiber - 21*rifts + fiber + broad*7 + fine*4 + wisps*3 + flame
    moss = np.maximum(0, (height-.73)*2.9 + fine*.3 + broad*.24-.36) * 55
    shimmer = rng.normal(0, 2.7, (h,w)).astype(np.float32)
    rgb = np.stack((47+light*1.13+incandescent*62+shimmer-moss*.46,
                    36+light*.83+incandescent*39+shimmer*.66+moss*.40,
                    27+light*.59+incandescent*19+shimmer*.44+moss*.14), axis=2)
    # Rectified photographic grain from Shawn Miller's public-domain Library of Congress redwoods.
    # Ring coordinates wrap the sampled material onto the modeled, flared bole.
    tx = np.clip((.5+.39*side+.055*np.sin(height*8+variant))*BARK.shape[1],0,BARK.shape[1]-1).astype(int)
    ty = np.clip((.025+height*(.73+.04*variant)+variant*.042)*BARK.shape[0],0,BARK.shape[0]-1).astype(int)
    sample=BARK[ty,tx]
    gray=sample @ np.array([.299,.587,.114],np.float32)
    relief=np.clip((gray-49)*.83,-29,50)
    rgb += relief[:,:,None]*np.array([.86,.76,.59],np.float32)
    rgb = rgb*.86 + sample*np.array([.37,.28,.19],np.float32)
    # One intact photographed column retains real branch knots, moss, and broken bark grain.
    if variant == 1:
        cx=np.clip((.49+side*.48)*COLUMN.shape[1],0,COLUMN.shape[1]-1).astype(int)
        cy=np.clip(height*COLUMN.shape[0],0,COLUMN.shape[0]-1).astype(int)
        face=COLUMN[cy,cx]*np.array([1.62,1.56,1.44])+np.array([6,8,7])
        # Blend the photograph through the flared bases so the bark continues onto the roots.
        weight = (.93-.32*np.maximum(0,(height-.76)/.24))[:,:,None]
        rgb=rgb*(1-weight)+face*weight
    # A lit quarter faces the clearing; the opposing flank falls into deep green shadow.
    quarter = np.maximum(0, .85*ring-side*.5)
    shadow=np.clip(.39+.67*quarter+.18*broad,.25,1.14)
    crown_shade=1-.23*np.maximum(0,1-height/.69)
    rgb *= (shadow*crown_shade)[:,:,None]
    # Moss follows moist channels between the ridges; an irregular tongue climbs above each root flare.
    tongue=.755+.10*np.sin(side*5.8+variant)+.052*np.sin(side*12.7-variant)
    green=np.clip((height-tongue)*4.7+broad*.48+fine*.38+wisps*.20-.17,0,.91)
    shade_moss=(.58+.47*quarter+.18*broad)
    moss_rgb=np.stack((59+fine*19+wisps*12,76+fine*21+wisps*14,39+fine*13+wisps*8),axis=2)*shade_moss[:,:,None]
    rgb=rgb*(1-green[:,:,None])+moss_rgb*green[:,:,None]
    if variant==2:
        # A long healed fire scar with rough lips tucked into the shaded quarter.
        mid=.24+.075*np.sin(height*12)+.035*broad
        spread=np.clip(np.sin(np.clip((height-.40)/.56,0,1)*np.pi)**1.9*.26,0,.26)
        edge=spread-abs(side-mid)+.018*fine
        wound=np.clip(edge*24,0,.87)
        char=np.stack((27+fine*6+wisps*3,26+fine*5,21+fine*4),axis=2)
        rgb=rgb*(1-wound[:,:,None])+char*wound[:,:,None]
        rim=np.maximum(0,1-abs(edge+.012)*32)*np.clip(spread*12,0,1)
        rgb+=rim[:,:,None]*np.array([13,7,3])
    foot = h-30+10*np.cos(side*5+variant)-6*abs(side)**2
    alpha = np.minimum(np.clip(silo,0,1),np.clip(foot-yy,0,1))*255
    broken_top=(0,12,39)[variant]
    alpha*=np.clip((yy-broken_top+side*(4+8*variant)+fine*4)/2,0,1)
    trunk = Image.fromarray(np.dstack((rgb,alpha)).clip(0,255).astype(np.uint8))
    image = Image.new("RGBA",(w,h))
    # (stem attachment, side, lateral reach, rise at tip) for independent old scaffolds.
    # Their tops and terminal leaders occupy unequal heights, opening views between limbs.
    profiles=[
        [(38,-1,62,18),(67,1,86,32),(95,-1,115,40),(127,-1,140,51),
         (154,1,106,38),(183,-1,119,35),(221,1,147,37),(262,-1,168,45),
         (301,-1,137,19),(338,1,94,23),(419,-1,125,16),(530,1,68,6)],
        [(44,1,66,33),(62,-1,74,20),(90,1,116,43),(124,1,149,58),
         (142,-1,77,26),(171,-1,134,37),(194,1,165,49),(246,-1,135,55),
         (279,1,108,31),(322,1,156,36),(478,-1,93,13)],
        [(86,-1,109,63),(99,1,133,68),(131,1,96,39),(152,-1,163,66),
         (183,-1,127,23),(212,1,169,70),(269,-1,181,48),(291,1,110,23),
         (352,-1,132,35),(381,1,158,31),(438,1,98,8),(575,-1,109,15)]
    ]
    silhouettes=profiles[variant]
    # Low, uneven living boughs enter the corners when the tall trunks pass
    # close to the chase camera. Attach them behind the bole to preserve the
    # width of the readable trail and the exposed trunk and root silhouettes.
    low_profiles=(
        [(508,1,.77,-14),(658,-1,.71,24)],
        [(511,1,.52,15),(556,-1,.96,31),(689,1,.63,-23)],
        [(459,-1,.96,24),(602,1,.71,-20),(705,-1,.78,18)]
    )[variant]
    for j,(at,side,extent,lift) in enumerate(low_profiles):
        cx=float(axis[at,w//2])
        root_x=cx+side*float(radius[at,w//2])*.63
        room=(w-root_x if side>0 else root_x)-16
        understory_limb(image,root_x,at,side,room*extent,lift,seed+742+31*j)
    # Backlit crown cores sit on different axes, tempering the bare gap around each stem tip.
    for depth_y,offset,span in (
        [(38,1,55),(69,-19,65),(120,-43,70),(171,23,56),(226,-31,68)],
        [(58,-15,49),(98,21,62),(157,39,73),(203,-35,63),(250,22,47)],
        [(55,30,70),(93,-40,72),(156,-60,69),(194,48,75),(249,-30,65)]
    )[variant]:
        cx=float(axis[depth_y,w//2])+offset
        needle_mass(image,rand,cx,depth_y,span,span*.52,-1 if offset<0 else 1,rand.uniform(.72,.93))
    # Draw most limbs behind the bole; visible front attachments break the stripe down its centre.
    for front in (False,True):
        if front: image.alpha_composite(trunk)
        for j,(at,side,reach,rise) in enumerate(silhouettes):
            if (j%3==1)!=front: continue
            start=float(axis[at,w//2])+side*float(radius[at,w//2])*(.42 if front else .73)
            thickness=(4.8,7.6,10.5)[variant]*(.66+.43*reach/150)
            scaffold(image,rand,(start,at),side,reach,rise,rand.uniform(2,13),thickness,
                     rand.uniform(.75,1.15)*(1.10 if side<0 else .92),at<407)
    # A few broken limbs retain bare snags below the uneven live crown.
    above=ImageDraw.Draw(image)
    for at,side,length in [[(388,1,24)],[(519,1,28),(631,-1,13)],[(489,-1,43)]][variant]:
        ox=float(axis[at,w//2])+side*float(radius[at,w//2])*.8
        bend=(ox+side*length*.66,at-2); tip=(ox+side*length,at-9)
        above.polygon([(ox,at-3),bend,tip,(tip[0]-side*2,tip[1]+4),(bend[0],bend[1]+5),(ox,at+8)],
                      fill=color((57,48,36),.94))
        above.line([(ox,at-2),bend,tip],fill=color((101,78,48),.98),width=1)
    # Roots sweep beyond both sides with an asymmetric footprint and a layered, shaded front face.
    ax=float(axis[-1,0])
    for j in range((4,5,6)[variant]):
        right=(-1,1,-1,1,-1,1)[j]
        girth=rand.uniform(12,21)
        offset=right*(rand.uniform(16,39) if j<4 else rand.uniform(0,15))
        distance=rand.uniform(63,143) if j<3 else rand.uniform(32,99)
        distance=min(distance,w*.324-abs(offset)-girth*.24)
        start=h-rand.uniform(129,241) if j<3 else h-rand.uniform(71,131)
        root=buttress(seed+j*47,ax+offset,start,h-rand.uniform(4,17),distance,girth,right,
                      rand.uniform(.80,1.13) if right<0 else rand.uniform(.54,.91))
        image.alpha_composite(root)
    for j in range(3):
        size=rand.randint(55,102)
        tuft=fern(seed+j*113,(size,int(size*.45)),compact=True)
        px=int(w*.5 + rand.uniform(-100,90)-size*.5)
        image.alpha_composite(tuft,(px,h-tuft.height-rand.randint(8,19)))
    scrub=photo_foliage('under',rand.uniform(106,155),rand.uniform(48,64),.8,variant%2)
    image.alpha_composite(scrub,(int(ax-scrub.width*.5+rand.uniform(-31,34)),h-scrub.height-9))
    return image


def fern(seed, size, compact=False):
    rng = random.Random(seed)
    w,h=size
    factor=1 if compact else 2
    image=Image.new("RGBA",(w*factor,h*factor))
    draw=ImageDraw.Draw(image)
    w,h=image.size
    clusters=[(.25,.42),(.76,.52),(.53,.98)] if not compact else [(.48,.98)]
    for center, scale in clusters:
        cx,cy=w*center,h*.965
        for frond in range(19):
            theta=(frond+.2)/19*math.pi
            spread = math.cos(theta)*w*.50*scale*rng.uniform(.78,1.12)
            rise=h*(.25+.66*math.sin(theta)**.89)*scale*rng.uniform(.85,1.10)
            curl=h*.22*scale*(1-abs(math.sin(theta))*.59)
            point = lambda t: (cx+spread*t,cy-rise*t-curl*math.sin(math.pi*t))
            spine = [point(i/24) for i in range(25)]
            sunlight = rng.uniform(.68,1.27)*(1 if scale>.7 else .7)
            midrib = color((78,90,44),sunlight)
            draw.line(spine,fill=midrib,width=max(1,int(h*.005)))
            for k in range(2,24):
                t=k/24
                px,py=spine[k]; ex,ey=spine[k+1]
                mag=math.hypot(ex-px,ey-py)
                tx,ty=(ex-px)/mag,(ey-py)/mag
                blade=(.014+.046*math.sin(t*math.pi)**.72)*w*scale*rng.uniform(.78,1.12)
                for side in [-1,1]:
                    nx,ny=-ty*side,tx*side
                    tip=(px+blade*(nx*.83+tx*.76),py+blade*(ny*.83+ty*.76))
                    mid=(px+blade*(nx*.48+tx*.34),py+blade*(ny*.48+ty*.34))
                    edge=(px+blade*(nx*.43+tx*.55),py+blade*(ny*.43+ty*.55))
                    twist=sunlight*rng.uniform(.85,1.14)*(1.12 if side<0 else .9)
                    draw.polygon(((px,py),mid,tip,edge),fill=color((52,82,42),twist))
                    draw.line((mid,tip),fill=color((85,107,52),twist),width=1)
        for i in range(36):
            x=cx+rng.uniform(-.12,.12)*w*scale
            end=(x+rng.uniform(-.12,.12)*w*scale,cy-rng.uniform(.03,.20)*h*scale)
            draw.line((x,cy,*end),fill=color((54,76,42),rng.uniform(.65,1.16)),width=max(1,int(w*.003)))
    if factor!=1:
        image=image.resize(size,Image.Resampling.LANCZOS)
    return image


def moss_boulder(seed, size):
    rng=np.random.default_rng(seed)
    w,h=size
    yy,xx=np.mgrid[:h,:w]
    macro=noise(rng,w,h,12,8)
    fine=noise(rng,w,h,68,44)
    pebble=noise(rng,w,h,153,132)
    ux=(xx-w*.52)/(w*.47)
    vy=(yy-h*.73)/(h*.65)
    dome=1 - abs(ux)**2.4 - abs(vy)**1.85 + macro*.11
    surface=np.sqrt(np.clip(dome,0,1))
    cover=np.clip((-vy-.25+macro*.37+fine*.22)*2.4,0,1)
    luminance=np.clip(.45 + .40*surface -.34*ux - .39*vy +macro*.19+fine*.13+pebble*.06,.26,1.5)
    granite=np.stack((50+fine*12,56+fine*12,51+fine*11),axis=2)
    moss=np.stack((82+fine*24,90+fine*27,45+fine*16),axis=2)
    col=(granite*(1-cover[:,:,None])+moss*cover[:,:,None])*luminance[:,:,None]
    bottom=h-7-8*abs(ux)-3*np.cos(ux*7)
    a=np.minimum(np.clip(dome*28,0,1),np.clip(bottom-yy,0,1))*255
    rock=Image.fromarray(np.dstack((col,a)).clip(0,255).astype(np.uint8))
    for j,(sx,sy) in enumerate([(.68,.77),(.21,.98)]):
        tuft=fern(seed+j,(int(w*.34),int(h*.36)),compact=True)
        rock.alpha_composite(tuft,(int(w*sx-tuft.width*.5),int(h*sy-tuft.height)))
    return rock


for i in range(3):
    ATLAS.alpha_composite(redwood(2423+i*97,i),(480*i,0))
for i in range(3):
    ATLAS.alpha_composite(fern(470+i*392,(264,190)),(264*i,898))
for i in range(2):
    ATLAS.alpha_composite(moss_boulder(66+i*483,(300,206)),(800+300*i,898))
for i in range(3):
    clump=Image.new('RGBA',(365,248))
    if i!=2:
        clump.alpha_composite(fern(876+i*92,(235,145)),(40+i*20,94))
    scrub=photo_foliage('under',333-i*11,175+i*20,.88+i*.04,i%2)
    clump.alpha_composite(scrub,(i*8,239-scrub.height))
    if i%2==0:
        extra=photo_foliage('sprig',127,163,.86,i>0)
        clump.alpha_composite(extra,(12+i*20,239-extra.height))
    ATLAS.alpha_composite(clump,(365*i,1124))
# A projecting side bough in the atlas's spare corner is attached to the large
# photographic trunks in the backdrop, out of the racing line. It is precomposited
# once per viewport, so the hanging foliage does not add a per-frame sprite.
arch=Image.new('RGBA',(338,244))
limb=ImageDraw.Draw(arch)
limb.polygon([(-3,36),(38,45),(93,70),(154,76),(221,61),(298,96),
              (225,68),(156,86),(87,82),(35,61),(-3,57)],fill=(53,51,38,255))
limb.line([(-3,38),(46,50),(91,74),(157,78),(220,64)],fill=(107,93,61,255),width=2)
for i,(cx,cy,fw,fh,angle) in enumerate([(29,62,132,126,-19),(69,93,135,129,24),
    (119,65,112,123,-11),(151,96,116,129,32),(199,70,94,105,-16),
    (243,83,90,121,23),(281,104,75,79,-10),(307,101,46,87,23)]):
    # Enlarged, overlapping portions of the original grove photograph retain
    # their irregular leaf silhouettes. An elliptical feather hides crop seams.
    u=(89,151,179,128)[i%4];v=(57,75,61,91)[i%4]
    patch=LEAVES.crop((u,v,u+87,v+63)).resize((fw,fh),Image.Resampling.LANCZOS)
    px=np.array(patch,dtype=np.float32);yy,xx=np.mgrid[:fh,:fw]
    ex=(xx-fw*.5)/(fw*.50); ey=(yy-fh*.5)/(fh*.5)
    px[:,:,3]=np.clip(px[:,:,3]*1.65,0,255)*np.clip((1-ex*ex-ey*ey)*4,0,1)
    lit=(.7,.76,.91,.72,.95,.81,.94,.98)[i]
    px[:,:,:3]*=np.array([.88,1.04,.92])*lit
    patch=Image.fromarray(np.uint8(np.clip(px,0,255))).rotate(angle,Image.Resampling.BICUBIC,expand=True)
    arch.alpha_composite(patch,(round(cx-patch.width*.5),round(cy-patch.height*.30)))
ATLAS.alpha_composite(arch,(1098,1124))
ATLAS.save(HERE / 'forest-atlas.webp','WEBP',quality=84,method=6,alpha_quality=90)
print('forest-atlas.webp:', (HERE/'forest-atlas.webp').stat().st_size, 'bytes')




