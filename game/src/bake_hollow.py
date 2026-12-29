"""Bake the original Underbough hollow, photographed material on custom ray-traced geometry.

Source photographs (Creative Commons Zero / CC0):
Bark Brown 02, Rob Tuytel: https://polyhaven.com/a/bark_brown_02
The forest opening samples the game's forest-dawn.webp (see ASSETS.md).
Offline bake dependencies: NumPy and Pillow, plus the bundled source photographs.
"""
from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
W,H = 1536,864
F = W / 1.85
CX,CY = W*.5, H*.48
grid_y,grid_x = np.mgrid[:H,:W].astype(np.float32)
dx = (grid_x-CX)/F
dy = (grid_y-CY)/F
rng=np.random.default_rng(411)
bark = np.asarray(Image.open(ASSETS/"hollow-bark-source.jpg").convert("RGB"),np.float32)
forest = np.asarray(Image.open(ASSETS/"forest-dawn.webp").convert("RGB"),np.float32)


def sample(tex,u,v):
    """Wrap colour space at integer material repeats."""
    rows,cols=tex.shape[:2]
    x=np.mod(u,1)*cols
    y=np.mod(v,1)*rows
    xx=x.astype(np.int32)%cols
    yy=y.astype(np.int32)%rows
    fx=(x-np.floor(x))[...,None]
    fy=(y-np.floor(y))[...,None]
    a=tex[yy,xx]*(1-fx)+tex[yy,(xx+1)%cols]*fx
    b=tex[(yy+1)%rows,xx]*(1-fx)+tex[(yy+1)%rows,(xx+1)%cols]*fx
    return a*(1-fy)+b*fy


def section(x,y,z):
    # The trunk veers into an earthen hollow. Neither its radius nor its adzed rim is round.
    xx=(x-.29*np.sin(.39*z)-.032*z)/4.3
    yy=(y-.254*z+.27*np.sin(.60*z)) / 3.18
    a=np.arctan2(yy,xx)
    s=np.sqrt(xx*xx+yy*yy)
    bulge=1+.13*np.sin(3*a+.16*z)+.08*np.sin(5*a-.33*z+.6)
    bulge+=.057*np.sin(9*a+.46*z)+.020*np.sin(23*a-.48*z)
    bulge+=.046*np.sin(1.17*z+.87*np.sin(a))+.024*np.sin(2.44*z+3*a)
    return s-bulge,a


# Rays originate inside the trunk. Store the first wall crossing and reveal the exterior beyond
# the broken rear arch. Keep material space tied to the 3D wall coordinates.
depth=np.full((H,W),np.inf,np.float32)
angles=np.zeros((H,W),np.float32)
for start in range(0,H,48):
    end=min(start+48,H)
    rx,ry=dx[start:end],dy[start:end]
    last=np.full(rx.shape,-1.0,dtype=np.float32)
    d=depth[start:end]
    aout=angles[start:end]
    for z in np.arange(.18,26,.11,dtype=np.float32):
        sd,a=section(rx*z,ry*z,z)
        hit=(sd>=0)&(last<0)&np.isinf(d)
        if np.any(hit):
            zh=z-.11+.11*np.clip(-last[hit]/np.maximum(.00001,sd[hit]-last[hit]),0,1)
            aa=a[hit]
            lip=21.4+1.23*np.sin(4*aa)+.7*np.sin(9*aa+.5)+.36*np.sin(25*aa+.6)
            d[hit]=np.where(zh<lip,zh,np.inf)
            aout[hit]=aa
        last=sd

# Outdoor photograph is only visible through the broken arch and the upper sunlight cleft.
yaw=np.arctan(dx)
pitch=np.arctan2(dy,np.sqrt(1+dx*dx))
background=sample(forest,.44+.72*yaw,.39+.54*pitch)
# Cool skylight reaches the bottom from the creek. Keep the distant canopy
# subdued so the sun coming in above is the brightest light in the shaft.
background=np.clip(background*np.array([.56,.69,.78])+[9,15,20],0,255)
out=background.copy()
hit=np.isfinite(depth)
wall=np.where(hit,depth,16.)
x,y=dx*wall,dy*wall
a=angles
u=a*.67+.12*np.sin(wall*.38+a*3)+.036*np.sin(wall*.8+a*5)
v=wall*.155+.05*np.sin(a*7)
scan=sample(bark,u,v)
# Finite differences of the wall implicit surface yield inward normals.
e=.004
nx=-(section(x+e,y,wall)[0]-section(x-e,y,wall)[0])
ny=-(section(x,y+e,wall)[0]-section(x,y-e,wall)[0])
nz=-(section(x,y,wall+e)[0]-section(x,y,wall-e)[0])
mag=np.sqrt(nx*nx+ny*ny+nz*nz)+1e-8
nx/=mag;ny/=mag;nz/=mag
sun=np.maximum(0,-.66*nx-.43*ny+.60*nz)
secondary=np.maximum(0,-.1*nx-.02*ny+.995*nz)
resin=.18*np.maximum(0,np.cos(a*4+.24*wall))*np.maximum(0,np.cos(1.1*wall))**2
light=.20+.59*sun+.18*secondary+resin*.7
base=(scan*np.array([1.25,1.02,.85])+[21,10,4])*light[...,None]
ao=np.clip(.76+scan.mean(axis=2)*.002,0,1)
base*=ao[...,None]
fog=np.clip((wall-6)*.015,0,.18)
base=base*(1-fog[...,None])+np.array([74,86,80])*fog[...,None]
out[hit]=base[hit]
# Split crown receives overhead sun. Its outline follows several distinct
# breaks in the timber, with a broader opening near the camera and long shards
# at the lower end. A wide spill lights the nearby wall while preserving grain.
px,py=grid_x/W,grid_y/H
centre=.292+.046*py+.009*np.sin(py*17)
crown_x=(px-centre)/.144
fracture=.021*np.sin(71*px)+.013*np.sin(137*px+.6)+.007*np.sin(301*px)
fracture+=.006*np.sin(503*px+6*py)+.0023*np.sin(1089*px+9*py)
break_edge=.242-py-.207*crown_x**2+fracture
slit=break_edge>0
near_edge=np.maximum(-break_edge,0)
spill=np.exp(-near_edge/.14)*np.exp(-abs(px-centre)*2.8)
grain=np.clip(scan.mean(axis=2)/104,.35,1.25)
side_light=spill*(.51+.39*sun)*grain*hit*~slit
edge_light=np.exp(-near_edge/.014)*np.clip(.22+.68*nx+.32*nz,0,1)*grain*hit*~slit
out+=side_light[...,None]*np.array([88,56,28])+edge_light[...,None]*np.array([63,42,19])
upper_canopy=sample(forest,.43+(px-centre)*.77,.106+.48*py)
upper=np.clip(upper_canopy*np.array([.55,.50,.44])+np.array([128,121,99]),0,255)
out[slit]=upper[slit]
depth[slit]=np.inf


def project(p):
    return CX+F*p[0]/p[2],CY+F*p[1]/p[2]


def strand(points,radii,phase):
    """Depth-test a round root swept along a spline, with material-following fibres."""
    length=0.
    for p,q,r0,r1 in zip(points,points[1:],radii,radii[1:]):
        previous_length=length
        length+=np.linalg.norm(q-p)
        x0,y0=project(p);x1,y1=project(q)
        rr0=F*r0/p[2];rr1=F*r1/q[2];radius=max(rr0,rr1)+2
        xlo=max(0,int(min(x0,x1)-radius));xhi=min(W,int(max(x0,x1)+radius)+1)
        ylo=max(0,int(min(y0,y1)-radius));yhi=min(H,int(max(y0,y1)+radius)+1)
        if xlo>=xhi or ylo>=yhi: continue
        sx=grid_x[ylo:yhi,xlo:xhi]-x0;sy=grid_y[ylo:yhi,xlo:xhi]-y0
        vx=x1-x0;vy=y1-y0;ln=np.sqrt(vx*vx+vy*vy)+1e-6
        t=np.clip((sx*vx+sy*vy)/(ln*ln),0,1)
        qx=sx-t*vx;qy=sy-t*vy;rr=rr0+(rr1-rr0)*t
        inside=((qx*qx+qy*qy)<rr*rr) & (t>0) & (t<1)
        if not inside.any(): continue
        dz=np.sqrt(np.clip(1-(qx*qx+qy*qy)/np.maximum(.01,rr*rr),0,1))
        z=p[2]+(q[2]-p[2])*t-dz*(r0+t*(r1-r0))
        near=depth[ylo:yhi,xlo:xhi];mask=inside & (z<near)
        if not mask.any():continue
        side=(qx*(-vy)+qy*vx)/ln/np.maximum(rr,.01)
        tex=sample(bark,phase+.21*np.arcsin(np.clip(side,-1,1)), previous_length*.13+.13*t*np.linalg.norm(q-p))
        illumination=.32+.48*np.maximum(0,(-qx*.48-qy*.61)/np.maximum(rr,.01)+dz*.62)
        rgb=(tex*np.array([1.25,.95,.72])+[7,4,0])*illumination[...,None]
        out[ylo:yhi,xlo:xhi][mask]=rgb[mask]
        near[mask]=z[mask]


def bezier(a,b,c,d,steps):
    t=np.linspace(0,1,steps)[:,None]
    a,b,c,d=map(np.array,(a,b,c,d))
    return (1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d

# Crooked lateral root across the entry vault, with two tapering tendrils.
for anchor,control,endcontrol,tip,radius in [
  ((6.4,-3.2,5.1),(3.1,-.82,4.34),(2.37,-1.67,5.6),(2.52,-.30,6.6),.23),
  ((2.64,-.96,5.07),(2.50,-.45,5.9),(1.95,-.47,6.45),(2.12,-.15,6.75),.11),
  ((-6.7,-.35,6.2),(-2.7,.1,6.6),(-2.95,1.9,8.7),(-1.78,1.85,10),.28),
  ((-2.78,1.1,7.8),(-2.68,1.65,7.65),(-2.48,2.1,8.1),(-2.21,2.23,8.5),.09),
  ((6.8,2.5,3.8),(2.6,2.15,5.4),(2.38,1.4,8.1),(1.24,2.6,10.8),.54),
  ((-7.5,3.3,3.75),(-3.15,1.7,4.9),(-2.9,2.4,7.6),(-1.6,2.35,9.3),.4),
  ((.8,-5.7,7.5),(1.05,-2.25,7.8),(.2,-1.87,8.),(.36,-1.03,8.6),.15),
]:
    p=bezier(anchor,control,endcontrol,tip,54)
    t=np.linspace(0,1,len(p))
    strand(p,radius*(1-t)**.67+.006,rng.uniform(0,1))

for i in range(7):
    sign=rng.choice([-1,1]);z=rng.uniform(5.5,11.3);y_root=rng.uniform(-2.8,1.8)
    a0=(sign*5.9,y_root,z);a1=(sign*3.1,y_root-.34,z+.09)
    a2=(sign*2.7,y_root+.4,z+.55);a3=(sign*rng.uniform(2.3,3),y_root+.85,z+.8)
    p=bezier(a0,a1,a2,a3,18);r=rng.uniform(.028,.08)
    strand(p,np.linspace(r,.005,len(p)),rng.uniform())

# Ray/height-field intersection for the S-bending lower ramp. A cambered edge reveals
# the broad smooth heartwood and bark lip, unlike the heavily furrowed vertical walls.
with np.errstate(divide='ignore',invalid='ignore'):
    ramp_z=np.clip(2.30/np.maximum(dy-.115,.025),2,56)
    for _ in range(16):
        z = ramp_z
        xc=.70*np.sin(z*.34-.9)+.85*np.sin(z*.17-.85)
        s=(dx*z-xc)/(1.46+.33*np.sin(z*.52))
        y_surface=2.95+.132*z+.10*np.sin(z*.62)-.16*np.minimum(abs(s),1.2)**4
        y_surface+=3.8*np.exp(-np.maximum(z-7,0)/3.2)
        ramp_z=np.clip(.55*z+.45*y_surface/np.maximum(dy,.035),2,56)
    xc=.70*np.sin(ramp_z*.34-.9)+.85*np.sin(ramp_z*.17-.85)
    s=(dx*ramp_z-xc)/(1.46+.33*np.sin(ramp_z*.52))
    visible=(abs(s)<1)&(ramp_z>6.7)&(ramp_z<54)&(dy>.14)&(ramp_z<depth+.38)
    ramp_z=np.where(visible,ramp_z,np.inf)
rr=np.isfinite(ramp_z)
z=ramp_z[rr]
x=dx[rr]*z
xc=.7*np.sin(z*.34-.9)+.85*np.sin(z*.17-.85)
side=(x-xc)/(1.46+.33*np.sin(z*.52))
tex=sample(bark,side*.26+.026*np.sin(z*.54+side),z*.088)
grain=tex.mean(axis=1)
fine=np.sin((side+.018*np.sin(z*.71+side))*202)*1.8
edge=np.clip((np.abs(side)-.79)*6,0,1)
lit=np.clip(.55+.55*(z/13)+.18*np.cos(z*.91+side*2),.48,1.38)
smoothwood=np.stack([119+grain*.42,79+grain*.33,48+grain*.21],axis=-1)+fine[:,None]
barklip=(tex+[11,15,2])*np.array([.88,1.02,.71])
out[rr]=(smoothwood*(1-edge[:,None])+barklip*edge[:,None])*lit[:,None]
# As the camera advances, the near amber heartwood fills more of the view.
# The far ribbon sits in cool shade beside the creek opening.
distance_tint=np.clip((z-11.8)/10,0,1)
distance_tint=distance_tint**2*(3-2*distance_tint)
out[rr]*=(1-distance_tint[:,None]*np.array([.41,.29,.12]))
out[rr]+=distance_tint[:,None]*np.array([6,11,16])
far_veil=np.clip((z-20)/31,0,1)**1.2
out[rr]=out[rr]*(1-far_veil[:,None])+background[rr]*far_veil[:,None]
depth[rr]=z

# Moss grows in sheltered rough folds beneath the light opening.
moss=np.clip(.40+.40*np.sin(.92*wall+1.4*np.sin(a*6))+.29*np.sin(13*a+.49*wall)-.49,0,1)
rough=np.clip((scan[:,:,1]-.65*scan[:,:,0]-28)/26,0,1)
mask=hit&~rr&~slit
m=(.66*moss*rough*mask)[...,None]
out=out*(1-m)+np.array([87,90,44])*m
# A small wet seam descends along one side. Light catches the broken silver edge.
seam_x=W*(.155+.038*np.sin(grid_y/H*9)+.065*grid_y/H)
band=np.maximum(0,1-np.abs(grid_x-seam_x)/(2+.0014*grid_y))**2
water=band*np.clip((grid_y/H-.13)*11,0,1)*np.clip((.77-grid_y/H)*15,0,1)*mask
water*=.34+.5*np.maximum(0,np.cos(grid_y*.25+np.sin(grid_y*.057)))
out=out*(1-water[...,None]) + np.array([185,191,173])*water[...,None]
# Diagonal shafts brighten the suspended mist and catch irregular splinters.
px=grid_x/W;py=grid_y/H
ray=px-.287-.31*py
beam=(np.exp(-(ray/.085)**2)*.19+np.exp(-((ray-.035)/.013)**2)*.095+np.exp(-((ray+.025)/.026)**2)*.06)
beam*=np.exp(-py*.78)*np.clip((np.minimum(depth,14)-2)/6,0,1)
out=out*(1-beam[...,None])+np.array([238,206,149])*beam[...,None]
contrast=np.clip(1-.12*((px-.52)**2*2+(py-.49)**2),.85,1)
out*=contrast[...,None]
# Slight bloom is specific to the bright apertures.
rgb=Image.fromarray(np.uint8(np.clip(out,0,255)))
bright=np.maximum(0,np.asarray(rgb,dtype=np.float32)-179)*.16
glow=np.asarray(Image.fromarray(np.uint8(bright)).filter(ImageFilter.GaussianBlur(14)))
rgb=Image.fromarray(np.uint8(np.clip(out+glow,0,255)))
rgb.save(ASSETS/"hollow.webp",quality=88,method=6)
print("Baked the hollow",rgb.size,(ASSETS/"hollow.webp").stat().st_size,"bytes")
