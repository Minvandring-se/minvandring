"""Fyller på sjöarna och älvarna i terrängkartan ur Overture Maps (data från OpenStreetMap, ODbL).

    python scripts/terrang/sjoar.py <mapp> [2026-12-16.0]
    python scripts/terrang/terrang.py <mapp> rita

Copernicus egen karta över vatten saknar många sjöar, även stora som Pieskehaure och Gjende. Körs efter terrang.py och
ritar in sjöarna, de breda älvarna och älvarnas mittlinjer i mosaiken i samma mapp. Behöver pyarrow, shapely, numpy och pillow.
"""
import math, os, sys
import numpy as np
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
from PIL import Image, ImageDraw
from shapely import wkb

MAPP = sys.argv[1]
UTGAVA = sys.argv[2] if len(sys.argv) > 2 else '2026-12-16.0'
VAST, OST, SYD, NORR = 4, 32, 54, 72
NLAT, NLNG = 3600, 1800  # samma mosaik som i terrang.py
MINSTA_KM2 = .02

falt = pc.field
d = ds.dataset(f'overturemaps-us-west-2/release/{UTGAVA}/theme=base/type=water', filesystem=fs.S3FileSystem(anonymous=True, region='us-west-2'), format='parquet')
ruta = (falt('bbox', 'xmin') > VAST) & (falt('bbox', 'xmax') < OST) & (falt('bbox', 'ymin') > SYD) & (falt('bbox', 'ymax') < NORR)
# Sjöar som är för små i båda leden hämtas aldrig.
stor = (falt('bbox', 'ymax') - falt('bbox', 'ymin') > .001) & (falt('bbox', 'xmax') - falt('bbox', 'xmin') > .0015)
rader = d.scanner(columns={'form': falt('geometry')}, filter=ruta & ((stor & falt('subtype').isin(['lake', 'reservoir', 'water'])) | (falt('subtype') == 'river'))).to_batches()

mosaik = np.memmap(os.path.join(MAPP, 'vatten.dat'), np.uint8, 'r+', shape=((NORR - SYD) * NLAT, (OST - VAST) * NLNG))
antal = alvar = 0
for b in rader:
    for form in b.column('form'):
        g = wkb.loads(form.as_py())
        if g.geom_type == 'LineString':
            # Linjen håller ihop älven där den är för smal för att vara en yta. Den blir en bildpunkt bred.
            p = np.array(g.coords)[:, :2]
            kol, rad = (p[:, 0] - VAST) * NLNG, (NORR - p[:, 1]) * NLAT
            k0, r0 = int(kol.min()), int(rad.min())
            bild = Image.new('L', (int(kol.max()) - k0 + 1, int(rad.max()) - r0 + 1))
            ImageDraw.Draw(bild).line(list(zip(kol - k0 - .5, rad - r0 - .5)), fill=255, width=1)
            del_ = mosaik[r0:r0 + bild.height, k0:k0 + bild.width]
            np.maximum(del_, np.asarray(bild), out=del_)
            alvar += 1
            continue
        if 'Polygon' not in g.geom_type or g.area * 111.3 ** 2 * math.cos(math.radians(g.centroid.y)) < MINSTA_KM2:
            continue
        x0, y0, x1, y1 = g.bounds
        k0, r0 = int((x0 - VAST) * NLNG), int((NORR - y1) * NLAT)
        storlek = (int((x1 - VAST) * NLNG) - k0 + 1, int((NORR - y0) * NLAT) - r0 + 1)
        for p in getattr(g, 'geoms', [g]):
            bild = Image.new('L', storlek)
            rita = ImageDraw.Draw(bild)
            for i, ring in enumerate([p.exterior, *p.interiors]):
                rita.polygon([((x - VAST) * NLNG - k0 - .5, (NORR - y) * NLAT - r0 - .5) for x, y, *_ in ring.coords], fill=0 if i else 255)
            del_ = mosaik[r0:r0 + storlek[1], k0:k0 + storlek[0]]
            np.maximum(del_, np.asarray(bild), out=del_)
        antal += 1
mosaik.flush()
print(antal, 'sjöar och breda älvar,', alvar, 'linjer')
