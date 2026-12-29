"""Original procedural redwood heartwood, bark and moss. Rebuild with NumPy, SciPy and Pillow."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image

SIZE = 768
rng = np.random.default_rng(863392)
y, x = np.indices((SIZE, SIZE), dtype=np.float32)


def field(y_scale, x_scale):
    n = rng.standard_normal((SIZE, SIZE)).astype(np.float32)
    n = gaussian_filter(n, (y_scale, x_scale), mode="wrap")
    return n / max(.0001, n.std())


def dye(color, detail, contrast):
    return np.array(color)[None, None, :] + detail[:, :, None] * np.array(contrast)


# Breadth of the vascular bundles and length of the scratches follow the grain.
bend = 5.7 * field(40, 35) + 1.65 * field(12, 12)
phase = x + bend
knots = np.zeros_like(y)
for kx, ky, width, length in [(231, 209, 12, 24), (509, 517, 8, 17), (156, 610, 4, 8)]:
    dx = x - kx
    dy = (y - ky + SIZE / 2) % SIZE - SIZE / 2
    r = np.sqrt((dx / width) ** 2 + (dy / length) ** 2)
    phase -= dx * np.exp(-(.66 * r) ** 2) * 1.7
    knots += np.exp(-r**2 * 1.25) * (-30 + 6 * np.cos(r * 26))

rings = np.sin(phase * .52 + 2.4 * np.sin(.07 * phase))
latewood = np.maximum(0, rings) ** 5
bundle = field(29, 1.5)
micro = field(5, .42)
coords = np.array([y, phase])
bundle = map_coordinates(bundle, coords, order=1, mode="grid-wrap")
micro = map_coordinates(micro, coords, order=1, mode="grid-wrap")
streak = -np.minimum(4, np.maximum(0, bundle - .38)**2) * 10
checks = -np.minimum(3, np.maximum(0, micro - 1.2)) * np.maximum(0, field(12, 3) + .25) * 11
broad = field(43, 13)
figure = field(14, 33) * np.clip(field(65, 28) + .5, 0, 1)
value = 8*broad + 5.3*figure + 1.5*bundle + 2.5*micro - 5.5*latewood + streak + checks + knots + field(.15,.15)*2
tree = dye((160, 103, 56), value, (1,.83,.62))

edge = np.abs(x - SIZE/2)/(SIZE/2)
# The centre is worn smooth; the bark-peel scars reach unequal distances in
# from each side. Their long-scale silhouette remains visible around a bend.
shoulder = .66 + .061*field(62,34) + .033*field(22,16) + .013*field(4,4)
shoulder = np.clip(shoulder,.46,.81)
bark_factor = np.clip((edge-shoulder)*9.2,0,1)
bark_factor = bark_factor*bark_factor*(3-2*bark_factor)
fissure = np.maximum(0, field(36, 2.1)-.2) ** 1.4
bark_d = 16*field(11, 3) + 9*field(4, 1.2) + 4*field(.6,.65) - 19*fissure
bark = dye((83, 61, 43), bark_d, (1,.82,.59))
# Retain a little sensor-scale surface relief in the polished wood, with actual
# CC0 scanned Bark Brown 02 colour and fissure structure on the outside margins.
scan = np.asarray(Image.open(Path(__file__).with_name("hollow-bark-source.jpg")).convert("RGB")
                  .resize((SIZE,SIZE), Image.Resampling.LANCZOS), dtype=np.float32)
lum = scan @ np.array([.213,.715,.072])
fine_relief = lum-gaussian_filter(lum, 2.8, mode="wrap")
tree += fine_relief[...,None]*np.array([.43,.34,.23])
bark = .75*scan*np.array([1.13,.91,.72]) + .25*bark
tree = tree*(1-bark_factor[...,None]) + bark*bark_factor[...,None]
# Damp pockets keep a dense growth of uneven olive cushions beside bare
# surface and a few small pale lichens on the sheltered, scanned wood.
growth = .69*field(23,13) + .32*field(7,6) + .18*field(2.2,1.9)
moss_factor = bark_factor*np.clip(.61+(edge-.77)*1.95+growth,0,1)
clumps=field(3.2,3.8)
leaflets=field(.64,.78)
cushion=gaussian_filter(moss_factor*(.65+.19*field(9,8)) + clumps*.095,1.5,mode="wrap")
relief=np.clip((np.roll(cushion,2,axis=0)-np.roll(cushion,3,axis=1))*47,-17,17)
moss_d=12.8*clumps + 9.2*leaflets + 8.1*np.maximum(0,leaflets-.25) + relief
moss=dye((70,83,43), moss_d, (1.05,1.01,.57))
moss += np.clip(field(6,5)+.1,0,1)[...,None]*np.array([9.5,7.2,-2.5])
tree=tree*(1-moss_factor[...,None])+moss*moss_factor[...,None]
lichen = np.clip(.67*field(3.5,2.4)+.48*field(.82,.72)-1.12,0,1)
lichen *= .62*bark_factor*(1-moss_factor)*np.clip(field(17,11),0,1)
tree=tree*(1-lichen[...,None])+np.array([159,151,108])*lichen[...,None]

# Sunlight filters through branches above the slope. Shearing the noise field
# aligns broken shadows diagonally across the grain; wrap both axes to keep the
# baked material continuous as the route streams across 32-metre sections.
shear=np.array([y+.41*x, x])
long_light=map_coordinates(field(14,79),shear,mode='grid-wrap',order=1)
small_light=map_coordinates(field(4.5,28),shear,mode='grid-wrap',order=1)
canopy=.42*field(47,34)+.41*long_light+.17*small_light
sun=np.clip(.53+.62*canopy,0,1)
sun=sun*sun*(3-2*sun)
bounce=.70+.45*sun-.073*edge**2
tree*=bounce[...,None]
tree+=(sun[...,None]*np.array([11.,7.,2.]))+((1-sun)[...,None]*np.array([1.,4.7,5.6]))
# Irregular raised bark forms a narrow shoulder at each side of the hollowed log.
# A 768-pixel width spans 10.6 metres. Give the ridge a 20–35 cm crest and
# keep the optical relief confined to the outside metre of each bank.
distance=np.minimum(x,SIZE-1-x)
right=x>SIZE*.5
def margin(shape):
    """Sample each bank along its own wrapped grain line, without a join at the tile ends."""
    return np.where(right,shape[:,[SIZE*7//8]],shape[:,[SIZE//8]])

silhouette=margin(field(29,12))
breaks=margin(field(7.5,4))
scruff=margin(field(2.0,2))
brow=np.clip(28.0+5.0*silhouette+2.7*breaks+1.5*scruff,17,42)
inner=np.clip(brow+22.0+4.5*margin(field(14,8))+2.7*breaks,39,69)
half=np.where(distance>brow,12.0+2.0*breaks,8.5+1.2*scruff)
crest=np.exp(-((distance-brow)/np.clip(half,5.0,19.5))**2)
# Dapple moves across interconnected moss cushions. Light-tipped tufts cover
# pieces of the crest while leaving worn bark ribs repeatedly visible.
velvet=field(3.1,2.4)
cushions=.48*field(12,5.3)+.36*field(5.1,3.8)+.20*velvet
cover=np.clip(.22+.39*crest+.77*cushions+.07*leaflets,0,1)
cover*=np.clip((inner-distance)/3.1,0,1)
curl=np.clip((distance+1)/(brow+.1),0,1)
heightmap=crest*(.71+.16*clumps)+.20*cover+.034*leaflets
dx=(np.roll(heightmap,-1,axis=1)-np.roll(heightmap,1,axis=1))*.5
dy=(np.roll(heightmap,-1,axis=0)-np.roll(heightmap,1,axis=0))*.5
normal=np.clip(1.-dx*1.83-dy*.91,.72,1.31)
# A rounded outer face falls into shadow. The crown catches light on a broken
# run of green-gold hairs rather than outlining the whole log uniformly.
round_light=(.49+.46*curl+.16*crest)*normal
bark_lum=scan @ np.array([.213,.715,.072])
ribs=np.clip(bark_lum-gaussian_filter(bark_lum,(5.6,2.4),mode='wrap'),-45,49)
raw_bark=.73*scan*np.array([1.23,.97,.72])+.27*dye((98,69,44),bark_d*.74+ribs*.44,(1,.72,.54))
hairs=field(.71,.64)
top_grit=12.4*velvet+7.0*hairs+8*np.maximum(0,hairs-.38)+7*crest
ridge_moss=dye((70,83,42),top_grit,(1.02,1.04,.61))
lit_tips=np.clip(velvet*.67+hairs*.32-.12,0,1)*crest
ridge_moss+=lit_tips[...,None]*np.array([17.,12.,2.])
shoulder_color=raw_bark*(1-cover[...,None])+ridge_moss*cover[...,None]
shoulder_color*=round_light[...,None]
shoulder_color*=bounce[...,None]
shoulder_color+=sun[...,None]*np.array([8.,4.,.8])+((1.-sun)[...,None]*np.array([1.,4.7,5.6]))
# A chipped lip of pale sapwood and a short inward cast shadow make the
# raised bark legible under rain. Slip occasional fibre tips onto the wood.
chip_detail=margin(field(4.0,4))
chip_gate=np.clip(.26+.56*breaks+.38*chip_detail,0,1)
lip=np.exp(-((distance-inner+1.6)/(1.25+.43*chip_gate))**2)*chip_gate
shadow=np.exp(-((distance-inner-2.8)/4.3)**2)*(.12+.15*crest+.10*(1-chip_gate))
tree*=1.-shadow[...,None]
shoulder_color+=lip[...,None]*np.array([57.,37.,16.])*bounce[...,None]
join=np.clip((inner+2.4-distance)/5.3,0,1)
join=join*join*(3.-2.*join)
tree=tree*(1.-join[...,None])+shoulder_color*join[...,None]

out=Path(__file__).with_name("heartwood.webp")
Image.fromarray(np.uint8(np.clip(tree,0,255))).save(out,quality=91,method=6)
print(out, out.stat().st_size)
