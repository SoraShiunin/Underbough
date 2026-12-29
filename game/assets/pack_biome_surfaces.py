"""Pack the original generated surface contact sheet into four periodic albedos.

Usage: python assets/pack_biome_surfaces.py source.png
The source image is not shipped with the playable HTML.
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image

def periodic(tile: Image.Image) -> Image.Image:
    # Preserve fine grains but match opposite borders so no seams move under
    # the rider. Correct only the alignment, do not mirror the full feature.
    a = np.array(tile.convert('RGB'), dtype=np.float32)
    k = a.shape[0]
    width = 32
    vertical = (a[0, :, :] + a[-1, :, :])*.5
    g = (np.cos(np.arange(width)/width*np.pi)+1)*.5
    a[:width] += (vertical-a[0])[None,:,:]*g[:,None,None]
    a[-width:] += (vertical-a[-1])[None,:,:]*g[::-1,None,None]
    horizontal = (a[:,0,:] + a[:,-1,:])*.5
    a[:,:width] += (horizontal-a[:,0])[:,None,:]*g[None,:,None]
    a[:,-width:] += (horizontal-a[:,-1])[:,None,:]*g[None,::-1,None]
    return Image.fromarray(np.uint8(np.clip(a,0,255)))

def run(source: Path, target: Path) -> None:
    img = Image.open(source).convert('RGB')
    w, h = img.size
    out = Image.new("RGB", (960,960))
    for k in range(4):
        x,y=k%2,k//2
        tile=img.crop((x*w//2+12,y*h//2+12,(x+1)*w//2-12,(y+1)*h//2-12))
        tile=periodic(tile.resize((480,480),Image.Resampling.LANCZOS))
        out.paste(tile,(x*480,y*480))
    out.save(target, quality=91, method=6)

if __name__ == "__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source",type=Path)
    cli.add_argument("--target",type=Path,default=Path(__file__).with_name("biome-surfaces.webp"))
    args=cli.parse_args()
    run(args.source,args.target)
