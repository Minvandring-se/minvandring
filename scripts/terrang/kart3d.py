"""Gör kartpaketen för Visa i 3D i public/3d: höjderna, sjöarna, satellitbilden, namnen, broarna och båtarna runt en led,
och omlandet: samma sak fast grövre långt ut åt alla håll, så att kartan inte tar slut.

    pip install numpy pillow rasterio pyarrow shapely
    python scripts/terrang/kart3d.py <mapp> [nyckel]

Mappen ska ligga utanför repot. Hämtar Copernicus höjdmodell och Sentinel-2 från Copernicus öppna arkiv på AWS, omlandets
bild och vatten från ESA WorldCover och broarna och båtarna från Overture Maps (OpenStreetMap).
Ett nytt område läggs till i OMRADEN här och i src/moduler/turer/logik/kart3d.ts.

Filerna hojder.bin och omland.bin är gzip. Uppackade har de en byte per värde i tre lager: de låga och de höga åtta bitarna av
höjdernas skillnad mot grannarna (i halvmeter, zigzag), och sedan vattnet (0 till 255).
"""
import gzip
import json
import math
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image, ImageFilter
from rasterio.enums import Resampling
from rasterio.merge import merge
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from rasterio.warp import reproject

REPO = Path(__file__).resolve().parents[2]

# ram: [väst, syd, öst, nord]. matt: höjdrutans bredd och höjd (ungefär 60 meter per ruta), och bilden är dubbelt så stor.
# omland: så långt från mitten omlandet når, i km åt varje håll.
# dagar: dagarna med klart väder, den bästa först. Nästa dag fyller i där det finns moln.
OMRADEN = {
    'padjelanta': {
        'ram': (16.25, 66.84, 17.995, 67.76),
        'matt': (1280, 1600),
        'omland': 200,
        'dagar': ('20230818', '20220818', '20250827', '20250713'),
        'brickor': ('WWQ', 'WXQ', 'WWR', 'WXR'),
    },
    'jamtland': {
        'ram': (11.86, 62.79, 13.0, 63.33),
        'matt': (960, 1008),
        'omland': 130,
        'dagar': ('20210828', '20180705'),
        'brickor': ('VUL', 'VUK'),
        'ljus': 1.2,
    },
}
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
DEM = 'https://copernicus-dem-30m.s3.amazonaws.com/'
WC_BILD = 'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/'
WC_KLASS = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/'
OVERTURE = '2026-12-16.0'
# Omlandets höjdruta och bild, i bildpunkter. Samma som OMLAND_RUTOR i kart3d.ts.
OMLAND_RUTOR, OMLAND_BILD = 640, 1280


def hojder(ram, w, h):
    v, s, o, n = ram
    kallor = []
    for lat in range(math.floor(s), math.ceil(n)):
        for lng in range(math.floor(v), math.ceil(o)):
            namn = f'Copernicus_DSM_COG_10_N{lat:02d}_00_E{lng:03d}_00_DEM'
            kallor.append(rasterio.open(f'/vsicurl/{DEM}{namn}/{namn}.tif'))
    m, t = merge(kallor, bounds=ram)
    ut = np.zeros((h, w), np.float32)
    reproject(m[0], ut, src_transform=t, src_crs='EPSG:4326', dst_transform=from_bounds(*ram, w, h), dst_crs='EPSG:4326', resampling=Resampling.average)
    return ut


def vatten(ram, w, h):
    """Sjöarna ur appens egna terrängrutor, den finaste som finns."""
    v, s, o, n = ram
    lng = v + (np.arange(w) + 0.5) / w * (o - v)
    lat = np.radians(n - (np.arange(h) + 0.5) / h * (n - s))
    mx, my = np.meshgrid((lng + 180) / 360, (1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / math.pi) / 2)
    ut, kvar = np.zeros((h, w), np.uint8), np.ones((h, w), bool)
    for z in (10, 9, 8):
        x, y = mx * 2**z, my * 2**z
        tx, ty = x.astype(int), y.astype(int)
        for a in np.unique(tx):
            for b in np.unique(ty):
                fil = REPO / f'public/terrang/{z}/{a}/{b}.webp'
                vilka = (tx == a) & (ty == b) & kvar
                if not fil.exists() or not vilka.any():
                    continue
                g = np.asarray(Image.open(fil).convert('L')).astype(int)
                rad = ((y[vilka] - b) * 512).astype(int).clip(0, 511)
                kol = ((x[vilka] - a) * 512).astype(int).clip(0, 511)
                ut[vilka] = np.clip((100 - g[rad, kol]) * 2.55, 0, 255)
                kvar[vilka] = False
    return ut


def scener(bricka, dag):
    """Mapparna i arkivet för en bricka en viss dag. Samma dag kan ha flera bearbetningar."""
    prefix = f'sentinel-s2-l2a-cogs/33/{bricka[0]}/{bricka[1:]}/{dag[:4]}/{int(dag[4:6])}/'
    svar = urllib.request.urlopen(f'{S2}?list-type=2&delimiter=/&prefix={prefix}').read().decode()
    return [p for p in re.findall(r'<CommonPrefixes><Prefix>([^<]+)', svar) if dag in p]


def las(adress, ram, w, h, hur):
    with rasterio.open(f'/vsicurl/{S2}{adress}') as k, WarpedVRT(k, crs='EPSG:4326', transform=from_bounds(*ram, w, h), width=w, height=h, resampling=hur) as v:
        return v.read()


def satellit(ram, w, h, dagar, brickor):
    def hamta(p):
        bild = las(p + 'TCI.tif', ram, w, h, Resampling.average)
        klass = las(p + 'SCL.tif', ram, w // 4, h // 4, Resampling.nearest)[0]
        moln = Image.fromarray(np.isin(klass, (3, 8, 9, 10)).astype(np.uint8) * 255)
        # Bara större moln, inte enstaka ljusa klippor.
        moln = moln.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.MaxFilter(9)).resize((w, h))
        return bild, np.asarray(moln) > 0

    jobb = [p for d in dagar for b in brickor for p in scener(b, d)]
    with ThreadPoolExecutor(8) as e:
        svar = list(e.map(hamta, jobb))
    ut, kvar = np.zeros((3, h, w), np.uint8), np.ones((h, w), bool)
    for utan_moln in (True, False):
        for p, (bild, moln) in zip(jobb, svar):
            vilka = kvar & (bild.min(0) > 0)
            if utan_moln:
                vilka &= ~moln
            ut[:, vilka] = bild[:, vilka]
            kvar &= ~vilka
            print(' ', p.split('/')[-2], f'{vilka.mean():.1%}')
    print('  saknas', f'{kvar.mean():.2%}')
    return Image.fromarray(ut.transpose(1, 2, 0))


def packa(z, v):
    x = np.round(z * 2).astype(np.int32)
    gissning = np.zeros_like(x)
    gissning[1:, 1:] = x[1:, :-1] + x[:-1, 1:] - x[:-1, :-1]
    gissning[0, 1:], gissning[1:, 0] = x[0, :-1], x[:-1, 0]
    d = x - gissning
    d = ((d << 1) ^ (d >> 31)).astype(np.uint16)
    lager = [(d & 255).astype(np.uint8), (d >> 8).astype(np.uint8), (v >> 4) * 17]
    return gzip.compress(b''.join(a.tobytes() for a in lager), 9, mtime=0)


def omlandsram(ram, km):
    v, s, o, n = ram
    mx, my = (v + o) / 2, (s + n) / 2
    dx, dy = km / (111.32 * math.cos(math.radians(my))), km / 111.32
    return mx - dx, my - dy, mx + dx, my + dy


def grovt(adresser, ram, n, klasser=None, lager=1):
    """Många filer hopsatta till en liten ruta. Havet har inga filer. klasser ger andelen av dem i stället för värdet."""
    def las_en(adress):
        try:
            with rasterio.open(f'/vsicurl/{adress}') as k:
                steg = max(1, int(k.width / (k.bounds.right - k.bounds.left) * (ram[2] - ram[0]) / n / 1.5))
                d = k.read(list(range(1, lager + 1)), out_shape=(lager, k.height // steg, k.width // steg), resampling=Resampling.nearest if klasser else Resampling.average)
                return d, from_bounds(*k.bounds, d.shape[2], d.shape[1])
        except rasterio.errors.RasterioIOError:
            return None

    with ThreadPoolExecutor(12) as e:
        bitar = [b for b in e.map(las_en, adresser) if b]
    ut = np.full((lager, n, n), np.nan, np.float32)
    for d, t in bitar:
        d = np.isin(d, klasser).astype(np.float32) if klasser else d.astype(np.float32)
        if lager > 1:
            d[:, (d == 0).all(0)] = np.nan
        for i in range(lager):
            ny = np.full((n, n), np.nan, np.float32)
            reproject(d[i], ny, src_transform=t, src_crs='EPSG:4326', dst_transform=from_bounds(*ram, n, n), dst_crs='EPSG:4326', resampling=Resampling.average, src_nodata=np.nan, dst_nodata=np.nan)
            ut[i] = np.where(np.isnan(ut[i]), ny, ut[i])
    return ut


def omland(ram, km, innanfor):
    """Höjderna, vattnet och bilden långt ut. innanfor är den skarpa bilden av området, som färgerna ska stämma med."""
    om = omlandsram(ram, km)
    grader = [(a, b) for a in range(math.floor(om[1]), math.ceil(om[3])) for b in range(math.floor(om[0]), math.ceil(om[2]))]
    hojdfil = lambda a, b: f'Copernicus_DSM_COG_10_N{a:02d}_00_E{b:03d}_00_DEM'
    z = np.nan_to_num(grovt([f'{DEM}{hojdfil(a, b)}/{hojdfil(a, b)}.tif' for a, b in grader], om, OMLAND_RUTOR)[0]).clip(0)
    klassfiler = sorted({f'{WC_KLASS}ESA_WorldCover_10m_2021_v200_N{a // 3 * 3:02d}E{b // 3 * 3:03d}_Map.tif' for a, b in grader})
    vatten_ = grovt(klassfiler, om, OMLAND_RUTOR, (80, 0))[0]
    vatten_ = np.where(np.isnan(vatten_) | (z <= 0.5), 1, vatten_)
    stor = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((OMLAND_BILD, OMLAND_BILD), Image.Resampling.BILINEAR))
    bild = np.nan_to_num(grovt([f'{WC_BILD}N{a:02d}/ESA_WorldCover_10m_2021_v200_N{a:02d}E{b:03d}_S2RGBNIR.tif' for a, b in grader], om, OMLAND_BILD, lager=3))
    glaciar, hog, blott = stor(grovt(klassfiler, om, OMLAND_RUTOR, (70,))[0]), stor(z), stor(vatten_)

    # Området inne i omlandets bild.
    v, s, o, n = ram
    kol = [round((x - om[0]) / (om[2] - om[0]) * OMLAND_BILD) for x in (v, o)]
    rad = [round((om[3] - y) / (om[3] - om[1]) * OMLAND_BILD) for y in (n, s)]
    inne = (slice(*rad), slice(*kol))
    facit = np.asarray(innanfor.resize((kol[1] - kol[0], rad[1] - rad[0]), Image.Resampling.BOX)).astype(np.float32)
    land = blott[inne] < 0.2

    # Bilden är årets medelvärde och har snö långt in på våren. Där läggs färgen som marken har på samma höjd i området.
    ljus = bild.mean(0)
    sno = np.clip((ljus - 900) / 700, 0, 1) * (1 - np.clip(glaciar * 1.5, 0, 1))
    hojdsteg = np.arange(0, 2001, 100)
    farg = np.zeros((len(hojdsteg), 3), np.float32)
    lagst = np.percentile(hog[inne][land], 2)
    for i, h in enumerate(hojdsteg):
        nara = land & (np.abs(hog[inne] - max(h, lagst)) < 120)
        farg[i] = np.median(facit[nara], axis=0) if nara.sum() > 40 else farg[i - 1]
    barmark = land & (sno[inne] < 0.05)
    ut = np.zeros((OMLAND_BILD, OMLAND_BILD, 3), np.float32)
    kvant = np.linspace(0, 100, 41)
    for c in range(3):
        # Samma fördelning av ljust och mörkt som i området.
        ut[..., c] = np.interp(bild[c], np.maximum.accumulate(np.percentile(bild[c][inne][barmark], kvant) + np.arange(41) * 1e-3), np.percentile(facit[..., c][barmark], kvant))
        ut[..., c] += (np.interp(hog, hojdsteg, farg[:, c]) - ut[..., c]) * sno
        ut[..., c] += (235 - ut[..., c]) * np.clip(glaciar * 1.5, 0, 1)
        ut[..., c] += (np.median(facit[..., c][blott[inne] > 0.9]) - ut[..., c]) * np.clip(blott * 1.4 - 0.2, 0, 1)
    return packa(np.round(z / 2) * 2, (vatten_ * 255).astype(np.uint8)), Image.fromarray(ut.clip(0, 255).astype(np.uint8))


def overfarter(ram):
    """Broarna på stigarna som [longitud, latitud], och båtarna som [namn, [punkter]]."""
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    import pyarrow.fs as fs
    import shapely
    from shapely import ops

    f, (v, s, o, n) = pc.field, ram
    d = ds.dataset(f'overturemaps-us-west-2/release/{OVERTURE}/theme=transportation/type=segment', filesystem=fs.S3FileSystem(anonymous=True, region='us-west-2'), format='parquet')
    rader = d.to_table(
        filter=(f('bbox', 'xmin') < o) & (f('bbox', 'xmax') > v) & (f('bbox', 'ymin') < n) & (f('bbox', 'ymax') > s),
        columns={'typ': f('subtype'), 'klass': f('class'), 'namn': f('names', 'primary'), 'flaggor': f('road_flags'), 'form': f('geometry')},
    ).to_pylist()
    broar, batar = set(), []
    for r in rader:
        linje = shapely.from_wkb(r['form'])
        if r['typ'] == 'water':
            batar.append([r['namn'] or '', [[round(x, 4), round(y, 4)] for x, y in linje.simplify(0.0005).coords]])
        elif r['klass'] in ('path', 'footway', 'track', 'bridleway', 'cycleway'):
            for g in r['flaggor'] or []:
                if 'is_bridge' in g['values']:
                    a, b = g['between'] or (0, 1)
                    p = ops.substring(linje, a, b, normalized=True).interpolate(0.5, normalized=True)
                    if v < p.x < o and s < p.y < n:
                        broar.add((round(p.x, 5), round(p.y, 5)))
    return {'broar': sorted(broar), 'batar': sorted(batar)}


def namn(ram):
    """Topparna och sjöarna ur public/osm/namn/karta, de största först."""
    v, s, o, n = ram
    toppar, sjoar = {}, {}
    for a in range(math.floor(v), math.floor(o) + 1):
        for b in range(math.floor(s * 2), math.floor(n * 2) + 1):
            fil = REPO / f'public/osm/namn/karta/{a}_{b}.json'
            if not fil.exists():
                continue
            k = json.loads(fil.read_text('utf8'))
            for lista, ut in ((k['toppar'], toppar), (k['sjoar'], sjoar)):
                for rad in lista:
                    if v + 0.02 < rad[1] < o - 0.02 and s + 0.01 < rad[2] < n - 0.01 and rad[3] > ut.get(rad[0], [0, 0, 0, 0])[3]:
                        ut[rad[0]] = rad
    lng_km = 111.32 * math.cos(math.radians((s + n) / 2))

    def glesa(rader, km, antal):
        ut = []
        for r in sorted(rader, key=lambda r: -r[3]):
            if len(ut) < antal and all(math.hypot((r[1] - u[1]) * lng_km, (r[2] - u[2]) * 111.32) > km for u in ut):
                ut.append(r)
        return ut

    # Glest utspridda toppar, så att också de lägre runt leden får namn.
    return {'toppar': glesa([r for r in toppar.values() if r[3] >= 700], 3.5, 90), 'sjoar': glesa(sjoar.values(), 2, 40)}


def main():
    mapp = Path(sys.argv[1])
    mapp.mkdir(parents=True, exist_ok=True)
    for nyckel, om in OMRADEN.items():
        if len(sys.argv) > 2 and sys.argv[2] != nyckel:
            continue
        print(nyckel)
        ram, (w, h) = om['ram'], om['matt']
        ut = REPO / 'public/3d' / nyckel
        ut.mkdir(parents=True, exist_ok=True)
        (ut / 'hojder.bin').write_bytes(packa(hojder(ram, w, h), vatten(ram, w, h)))
        (ut / 'namn.json').write_text(json.dumps({'kalla': '© OpenStreetMap', 'licens': 'ODbL 1.0', **namn(ram), **overfarter(ram)}, ensure_ascii=False, separators=(',', ':')), 'utf8')
        # Bilden sparas i mappen, så att bara det andra görs om nästa gång. Ta bort den för att hämta en ny.
        ra = mapp / f'{nyckel}.png'
        if not ra.exists():
            satellit(ram, w * 2, h * 2, om['dagar'], om['brickor']).save(ra)
        # Bilderna är mörka. Färgerna i appen är inställda efter den här ljusheten.
        bild = Image.open(ra).point([round(min(1, i / 255 * om.get('ljus', 1)) ** 0.6 * 255) for i in range(256)] * 3)
        hojd_, bild_ = omland(ram, om['omland'], bild)
        (ut / 'omland.bin').write_bytes(hojd_)
        bild_.save(ut / 'omland.webp', quality=62, method=6)
        bild.save(ut / 'mark-stor.webp', quality=62, method=6)
        bild.resize((w, h), Image.Resampling.LANCZOS).save(ut / 'mark.webp', quality=72, method=6)
        print('  ', {f.name: f.stat().st_size for f in sorted(ut.iterdir())})


main()
