"""Bake a wrapping weathered cedar tread, guided by the supplied CC0 bark scan."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
from scipy.ndimage import gaussian_filter, map_coordinates

root = Path(__file__).parent
n = 768
rng = np.random.default_rng(10837)
y, x = np.indices((n, n), dtype=np.float32)


def field(sy, sx):
    low = gaussian_filter(rng.normal(size=(n, n)).astype(np.float32), (sy, sx), mode="wrap")
    return low / max(.0001, float(low.std()))


def sample(src, cx, cy):
    return map_coordinates(src, (cy, cx), order=1, mode="grid-wrap")


wood = np.asarray(Image.open(root / "hollow-bark-source.jpg").convert("L").resize((n, n)), dtype=np.float32)
# The BK scan is not assumed to be perfectly seamless. Mirror an interior crop for
# continuous large features and use wrapped procedural detail across the repeat.
wood = np.asarray(ImageOps.mirror(Image.fromarray(wood.astype(np.uint8))), dtype=np.float32)
wood = np.pad(wood[n//4:3*n//4, n//4:3*n//4], ((n//4,n//4),(n//4,n//4)), mode="reflect")
warped_x = x + 3.1*field(41, 22) + 2.4*np.sin(y*np.pi*2/n) + 1.4*np.sin((y*3+x)*np.pi*2/n)
fine = sample(field(17, 1.5), warped_x, y) * 2.35
coarse = sample(field(47, 6), warped_x, y) * 2.60
wear = field(42, 21)*.47 + field(20, 12)*.35 + field(3.2, 2.5)*.18
needle = np.maximum(0, sample(field(3.2, .70), x+1.5*field(15, 11), y)-1.4) * np.clip(.45+wear,.1,1.9)
soft_scan = gaussian_filter(wood, (2.1, 2.1), mode="wrap")
relief = (wood-soft_scan)*.44 + (soft_scan-gaussian_filter(soft_scan,9, mode="wrap"))*.25
worn = 5*wear + fine + coarse + relief + 1.37*field(.54,.56) - 6.4*needle
verdigris = np.clip(wear-.27,0,1.0)*np.clip(.60+.5*field(18,19),0,1)
damp = np.clip(-(wear+.15),0,.80)
rgb = np.array([146., 131., 109.])+worn[...,None]*np.array([.88,.94,.87])
rgb += verdigris[...,None]*np.array([-18.,-3.,-17.])
rgb += damp[...,None]*np.array([-17.,-13.,-8.])
rgb -= np.maximum(0, field(2.4,.74)-1.82)[...,None]*np.array([7.5,6.3,4.6])
# Several buried branch collars and torn longitudinal checks. Work in a wrapping
# material domain; the wide fibre sweep is quiet, the sharp core stays confined
# to a small area. This adds directional evidence of wood rather than overlaying
# another full-screen contrast or sharpening pass.
def wrapped(a, centre):
    return (a-centre+n*.5) % n - n*.5

phase = field(24, 11)
grain_coord = x*.235 + 1.4*phase + 2.8*np.sin(2*np.pi*y/n+.66*np.sin(x*2*np.pi/n))
grain_coord += .42*field(8,3)
collar = np.zeros_like(x)
for cx, cy, rx, ry, yaw in [(132,199,22,47,-.15),(482,543,12,31,.10),(628,98,8,19,.14)]:
    yy = wrapped(y, cy); xx = wrapped(x,cx) + yaw*yy
    dist = np.sqrt((xx/rx)**2+(yy/ry)**2)+.035*phase
    line = np.exp(-((dist-1.07)/.105)**2)
    inner = np.exp(-(dist/.62)**2)
    collar += -12.0*line-14.0*inner+5.0*np.exp(-((dist-1.29)/.14)**2)
    grain_coord += .88*xx*np.exp(-(.69*dist)**2)
# Integer cycles match the horizontal repeat, while wind and moisture interrupt
# the fibres instead of leaving a uniform barcode in the rider's near field.
growth_phase = grain_coord + x*(2*np.pi*29/n-.235)
latewood = np.maximum(0,np.cos(growth_phase))**5
fibres = (3.4-12*latewood)*np.clip(.62+.23*wear,.17,.97)
cracks = np.zeros_like(x)
for cx,cy,long,girth in [(311,178,98,1.9),(678,533,56,1.4),(100,683,72,1.5),(406,610,47,1.1),(26,328,40,.9),(552,237,85,1.3)]:
    zz=wrapped(y,cy)/long
    width=np.maximum(0,1-zz**2)
    xx=wrapped(x,cx)-4*np.sin(zz*2.7)*width-2.2*phase
    cracks+=width**.6*np.exp(-((xx/np.maximum(.17,girth*width))**2))
rgb += (collar+fibres-26*cracks)[...,None]*np.array([.92,.93,.87])
# Broad, asymmetric checks are legible at the low-resolution fallback's
# footprint. Split, lifted silver lips and dark inner fibres share a contour.
# The substrate remains the original CC0-derived scan and is still periodic.
ridge=field(15,9); slow=field(59,15); dry=field(24,7)
tone=np.tanh((wood-gaussian_filter(wood,15,mode="wrap"))/23)
rgb+=(7.2*tone+4.4*slow)[...,None]*np.array([1.13,.91,.72])
checks=np.zeros_like(x);lips=np.zeros_like(x);weather=np.zeros_like(x)
for cx,cy,long,girth,drift in [(65,208,174,3.8,11),(202,581,138,4.4,-12),(316,354,122,3.2,13),
                              (391,20,190,3.7,-8),(539,466,234,4.6,14),(676,161,182,4.2,-17),
                              (732,615,94,2.4,8),(266,39,71,2.5,-11),(137,363,102,2.9,12)]:
    z=wrapped(y,cy)/long
    end=np.clip(1-z*z,0,1)
    lateral=wrapped(x,cx)-drift*np.sin(z*1.7)*end-3.1*ridge-2.7*slow
    width=.4+girth*end*(.95+.13*dry)
    checks+=end**.7*np.exp(-(lateral/width)**2)
    lips+=end**.6*np.exp(-((lateral-width*1.55)/(width*.89))**2)
    weather+=end*np.exp(-((lateral+width*2.5)/(width*3.1))**2)
    fork=lateral-(10.0+girth)*np.clip(z+.50,0,1)**1.4
    checks+=.78*end*np.exp(-(fork/(.45+1.45*end))**2)*np.clip((z+.60)*3,0,1)
rgb+=(-51*np.minimum(checks,1)+13*np.minimum(lips,1)-10*np.minimum(weather,1))[...,None]*np.array([1.05,.99,.88])
Image.fromarray(np.uint8(np.clip(rgb,0,255))).save(root / "weathered-heartwood.webp",quality=89,method=6)
