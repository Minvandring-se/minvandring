"""Höjdrutorna som terrängkartan ritas av när man har zoomat in, ur Copernicus DEM GLO-30.

    pip install numpy rasterio
    python scripts/terrang/hojdrutor.py

Skriver public/hojd: rutorna vid zoom 10 som finns i public/terrang och alla i fjällen (FJALL), 256 bildpunkter och hela
meter, packade som i kart3d.py utan vatten. En ruta som redan finns hoppas över, så ta bort mappen för att göra om allt.
"""
import gzip, json, math, os, sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np

os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='1', GDAL_HTTP_MULTIPLEX='YES', VSI_CACHE='TRUE')
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject

ROT = Path(__file__).resolve().parents[2] / 'public'
UT, Z, PX = ROT / 'hojd', 10, 256
DEM = 'https://copernicus-dem-30m.s3.amazonaws.com/'
# Fjällen i Sverige som ett band: latitud, västra och östra kanten.
FJALL = [(61.3, 12.1, 13.6), (62.0, 12.1, 14.0), (62.8, 12.0, 14.6), (63.6, 11.9, 14.6), (64.5, 13.0, 15.8), (65.2, 13.6, 16.8), (66.0, 14.3, 17.8), (66.8, 15.2, 18.8), (67.5, 15.9, 19.6), (68.1, 16.4, 20.6), (68.6, 17.8, 21.4), (69.1, 19.8, 21.4)]


def lage(x, y):
    """Övre vänstra hörnet av en ruta, i grader."""
    return x / 2**Z * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 2**Z))))


def rutorna():
    alla = {tuple(map(int, r.split('/'))) for r in json.loads((ROT / 'terrang' / 'index.json').read_text())['rutor'][str(Z)]}
    lat, vast, ost = zip(*FJALL)
    for y in range(2**Z):
        b = lage(0, y + .5)[1]
        if lat[0] <= b <= lat[-1]:
            a, o = ((np.interp(b, lat, k) + 180) / 360 * 2**Z for k in (vast, ost))
            alla |= {(x, y) for x in range(int(a), int(o) + 1)}
    return sorted(alla)


def packa(z):
    x = np.round(z).astype(np.int32)
    gissning = np.zeros_like(x)
    gissning[1:, 1:] = x[1:, :-1] + x[:-1, 1:] - x[:-1, :-1]
    gissning[0, 1:], gissning[1:, 0] = x[0, :-1], x[:-1, 0]
    d = x - gissning
    d = ((d << 1) ^ (d >> 31)).astype(np.uint16)
    return gzip.compress((d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes(), 9, mtime=0)


def grad(arg):
    """Höjderna ur en fil på en grad, för rutorna som ligger i den."""
    (lat, lng), rutor = arg
    namn = f'Copernicus_DSM_COG_10_N{lat:02d}_00_E{lng:03d}_00_DEM'
    try:
        kalla = rasterio.open(f'/vsicurl/{DEM}{namn}/{namn}.tif')
    except rasterio.errors.RasterioIOError as fel:
        if '404' in str(fel) or 'does not exist' in str(fel):
            return []  # bara hav
        raise
    ut = []
    with kalla:
        z = kalla.read(1)
        for x, y in rutor:
            (v, n), (o, s) = lage(x, y), lage(x + 1, y + 1)
            varden, vikt = np.zeros((2, PX, PX), np.float32)
            k = 20037508.342789244
            mal = from_bounds(x / 2**Z * 2 * k - k, k - (y + 1) / 2**Z * 2 * k, (x + 1) / 2**Z * 2 * k - k, k - y / 2**Z * 2 * k, PX, PX)
            for fran, till in ((z, varden), (np.ones_like(z), vikt)):
                reproject(fran, till, src_transform=kalla.transform, src_crs=kalla.crs, dst_transform=mal, dst_crs='EPSG:3857', resampling=Resampling.average, src_nodata=None, dst_nodata=0)
            ut.append(((x, y), varden, vikt > 0))
    return ut


def main():
    kvar = [r for r in rutorna() if not (UT / f'{r[0]}_{r[1]}.bin').exists()]
    if len(sys.argv) > 1:
        kvar = [tuple(map(int, a.split('/'))) for a in sys.argv[1:]]
    print(len(kvar), 'rutor', flush=True)
    UT.mkdir(exist_ok=True)
    i_grad, vantar = defaultdict(list), {}
    for x, y in kvar:
        (v, n), (o, s) = lage(x, y), lage(x + 1, y + 1)
        # Filerna slutar en halv bildpunkt fel, så en ruta nära kanten behöver också grannen.
        g = [(a, b) for a in range(math.floor(s - .001), math.floor(n + .001) + 1) for b in range(math.floor(v - .001), math.floor(o + .001) + 1)]
        vantar[x, y] = [len(g), np.zeros((PX, PX), np.float32), np.zeros((PX, PX), np.float32)]
        for a in g:
            i_grad[a].append((x, y))
    tot = 0
    with ProcessPoolExecutor(4) as p:
        jobb = sorted(i_grad.items())
        for i, ((_, rutor), svar) in enumerate(zip(jobb, p.map(grad, jobb))):
            for r, varden, finns in svar:
                vantar[r][1] += np.where(finns, varden, 0)
                vantar[r][2] += finns
            for r in rutor:
                vantar[r][0] -= 1
                if vantar[r][0] == 0:
                    _, summa, antal = vantar.pop(r)
                    data = packa(np.maximum(0, summa / np.maximum(antal, 1)))
                    (UT / f'{r[0]}_{r[1]}.bin').write_bytes(data)
                    tot += len(data)
            if i % 10 == 0:
                print(i, 'av', len(jobb), f'{tot / 1e6:.1f} MB', flush=True)
    finns = sorted(p.stem.replace('_', '/') for p in UT.glob('*.bin'))
    (UT / 'index.json').write_text(json.dumps({'kalla': 'Copernicus WorldDEM-30', 'rutor': finns}, separators=(',', ':')))
    print(len(finns), 'rutor', f"{sum(p.stat().st_size for p in UT.glob('*.bin')) / 1e6:.1f} MB")


if __name__ == '__main__':
    main()
