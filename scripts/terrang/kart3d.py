"""Gör kartrutorna för Visa i 3D i public/3d: höjderna, sjöarna, satellitbilden, namnen, vattendragen, broarna och båtarna.

    pip install numpy pillow rasterio pyarrow shapely mgrs
    python scripts/terrang/kart3d.py <mapp> <område> [<område> ...]
    python scripts/terrang/kart3d.py <mapp> --prova

Hela fjällen har ett gemensamt rutnät i fyra skärpor (NIVAER). Ett område är bara en ram: skriptet gör rutorna som saknas i
den, omlandet runt om och de grövre rutorna, och skriver vad som finns i src/moduler/turer/logik/rutor3d.json. Appen hämtar
rutorna runt turen, så turer kan gå mellan områden. Rutor som redan finns rörs inte. Lägg till --om för att göra om dem.
--vatten byter bara vattnet i rutorna som finns, efter vatten.py. --prova kontrollerar alla rutor och hämtar inget.
--skarpt gör bara bilderna i full skärpa (public/3d/skarp) för områden som redan finns.

Mappen ska ligga utanför repot och behåller det som har hämtats. Källorna är Copernicus höjdmodell och Sentinel-2 i de öppna
arkiven på AWS, ESA WorldCover (omlandets bild och vatten) och Overture Maps (OpenStreetMap, topparna, vattendragen, broarna och båtarna).

Rutan <nivå>/<kolumn>_<rad>.bin är gzip. Uppackad har den en byte per värde i tre lager: de låga och de höga åtta bitarna av
höjdernas skillnad mot grannarna (i halvmeter, zigzag), och sedan vattnet (0 till 255). Bilden intill är dubbelt så skarp.
"""
import gzip
import hashlib
import json
import math
import os
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

# Läs bara det som behövs av varje fil, och försök igen när en förbindelse stannar.
os.environ |= {'GDAL_DISABLE_READDIR_ON_OPEN': 'EMPTY_DIR', 'GDAL_HTTP_TIMEOUT': '30', 'GDAL_HTTP_LOW_SPEED_TIME': '8', 'GDAL_HTTP_LOW_SPEED_LIMIT': '2000', 'GDAL_HTTP_MAX_RETRY': '4', 'GDAL_HTTP_RETRY_DELAY': '1', 'GDAL_INGESTED_BYTES_AT_OPEN': '65536'}
import rasterio
from PIL import Image, ImageDraw, ImageFilter
from rasterio.enums import Resampling
from rasterio.merge import merge
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from rasterio.warp import reproject

REPO = Path(__file__).resolve().parents[2]

# Skärporna: rutans bredd och höjd i grader, och höjdvärdena i den. Kolumnen är longituden och raden latituden delat med
# rutans mått. Nivå 3 är omlandet. Samma som NIVAER i src/moduler/turer/logik/rutor3d.ts.
NIVAER = ((0.5, 0.25, 384, 448), (1, 0.5, 384, 448), (2, 1, 384, 448), (2, 1, 192, 224))
OMLAND = 3
# Så långt utanför ett område behövs omlandet, i km.
OMLAND_KM = 200
INDEX = REPO / 'src/moduler/turer/logik/rutor3d.json'
UT = REPO / 'public/3d'
# Omlandets färger, uträknade en gång ur de första områdena så att alla rutor passar ihop.
FARGFIL = Path(__file__).with_name('omlandsfarg.json')

# ram: [väst, syd, öst, nord], och allt som rutorna täcker kommer med. dagar: dagarna med klart väder, den bästa först. Utan
# dagar letar skriptet själv upp de molnfriaste. Nästa dag fyller i där det finns moln.
OMRADEN = {
    'padjelanta': {'ram': (16, 66.75, 18, 68), 'dagar': ('20230818', '20220818', '20250827', '20250713')},
    'jamtland': {'ram': (11.5, 62.75, 13, 63.5), 'dagar': ('20210828', '20180705'), 'ljus': 1.2},
    'abisko': {'ram': (17.5, 67.5, 19.5, 68.75)},
    'saltoluokta': {'ram': (18, 66.75, 19, 67.5)},
    'hemavan': {'ram': (14.5, 65.5, 16.5, 66.25)},
    'arjeplog': {'ram': (15.5, 66, 18.5, 66.75)},
    'rogen': {'ram': (11.5, 61.75, 13.5, 62.75)},
    'salen': {'ram': (12, 61, 13.5, 61.75)},
    'valadalen': {'ram': (13, 62.75, 13.5, 63.5)},
    'borgafjall': {'ram': (14, 64.5, 16, 65.5)},
    'arevattnet': {'ram': (14, 65.5, 14.5, 65.75)},
    'gransleden': {'ram': (16, 68, 17.5, 68.25)},
    'treriksroset': {'ram': (19.5, 68.5, 21, 69.25)},
    'oviken': {'ram': (13.5, 62.75, 14.5, 63.5)},
    'vemdalen': {'ram': (13.5, 62, 14.5, 62.75)},
    'skacker': {'ram': (12, 63.5, 13.5, 64.25)},
    'hotagen': {'ram': (13.5, 63.5, 15, 64.5)},
    'frostviken': {'ram': (15, 64.25, 15.5, 64.5)},
    'vilhelmina': {'ram': (16, 64.5, 17, 65.5)},
    'sorsele': {'ram': (16.5, 65.5, 17, 66)},
    'nasafjall': {'ram': (15, 66.25, 15.5, 66.75)},
    'ultevis': {'ram': (19, 66.75, 19.5, 67.5)},
    'kalix': {'ram': (19.5, 67.5, 20, 68)},
    'tornetrask': {'ram': (19.5, 68, 20.5, 68.5)},
    'transtrand': {'ram': (12, 60.75, 13.5, 61)},
    'gaddede': {'ram': (13.5, 64.5, 14, 65)},
    'grane': {'ram': (14, 65.75, 14.5, 66)},
    'laxsjo': {'ram': (15, 63.75, 15.5, 64.25)},
    'sulitelma': {'ram': (15.5, 66.75, 16, 67.25)},
    'uddjaure': {'ram': (17, 65.75, 19, 66)},
    'karats': {'ram': (18.5, 66, 19.5, 66.75)},
    'kiruna': {'ram': (19.5, 67.25, 21, 67.5)},
    'vittangi': {'ram': (20, 67.5, 21, 68)},
    'soppero': {'ram': (20.5, 68, 21.5, 68.5)},
    'karesuando': {'ram': (21, 68.5, 21.5, 69.25)},
    'muddus': {'ram': (19.5, 66.5, 20.5, 67.25)},
}
# Somrarna som skriptet letar i, och månaderna när fjällen är barmark och gröna.
AR, MANADER = range(2018, 2027), (7, 8)
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
DEM = 'https://copernicus-dem-30m.s3.amazonaws.com/'
WC_BILD = 'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/'
WC_KLASS = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/'
OVERTURE = '2026-12-16.0'
def finns(adress):
    """En fil som inte finns är hav. Allt annat är ett fel på nätet, och då får det inte bli hav."""
    try:
        urllib.request.urlopen(urllib.request.Request(adress, method='HEAD'), timeout=20)
    except urllib.error.HTTPError as fel:
        if fel.code in (403, 404):
            return False
    return True


def hojder(ram, w, h):
    # Lite utanför ramen, eftersom filerna inte slutar precis på graden. Annars blir rutans kant för låg.
    v, s, o, n = ut_ram = ram[0] - 0.002, ram[1] - 0.002, ram[2] + 0.002, ram[3] + 0.002
    kallor = []
    for lat in range(math.floor(s), math.ceil(n)):
        for lng in range(math.floor(v), math.ceil(o)):
            namn = f'Copernicus_DSM_COG_10_N{lat:02d}_00_E{lng:03d}_00_DEM'
            try:
                kallor.append(rasterio.open(f'/vsicurl/{DEM}{namn}/{namn}.tif'))
            except rasterio.errors.RasterioIOError:
                if finns(f'{DEM}{namn}/{namn}.tif'):
                    raise
    m, t = merge(kallor, bounds=ut_ram)
    ut = np.zeros((h, w), np.float32)
    reproject(m[0], ut, src_transform=t, src_crs='EPSG:4326', dst_transform=from_bounds(*ram, w, h), dst_crs='EPSG:4326', resampling=Resampling.average)
    return ut


def rutram(n, kol, rad):
    b, h = NIVAER[n][:2]
    return kol * b, rad * h, (kol + 1) * b, (rad + 1) * h


def rutor_i(n, ram):
    b, h = NIVAER[n][:2]
    v, s, o, no = ram
    return [(k, r) for k in range(math.floor(v / b), math.ceil(o / b)) for r in range(math.floor(s / h), math.ceil(no / h))]


def fil(n, ruta, typ):
    return UT / str(n) / f'{ruta[0]}_{ruta[1]}.{typ}'


def skriv(n, ruta, z, v, bild):
    fil(n, ruta, 'bin').parent.mkdir(parents=True, exist_ok=True)
    fil(n, ruta, 'bin').write_bytes(packa(z, v))
    bild.save(fil(n, ruta, 'webp'), quality=62, method=6)


def vatten(ram, w, h):
    """Sjöarna, havet och de breda älvarna ur public/vatten, och längre bort ur appens terrängrutor."""
    v, s, o, n = ram
    lng = v + (np.arange(w) + 0.5) / w * (o - v)
    lat = np.radians(n - (np.arange(h) + 0.5) / h * (n - s))
    mx, my = np.meshgrid((lng + 180) / 360, (1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / math.pi) / 2)
    ut, kvar = np.zeros((h, w), np.uint8), np.ones((h, w), bool)
    f = 4  # så många delar räknas varje bildpunkt i, så att stränderna blir mjuka
    for a in range(int(mx.min() * 1024), int(mx.max() * 1024) + 1):
        for b in range(int(my.min() * 1024), int(my.max() * 1024) + 1):
            fil = REPO / f'public/vatten/{a}_{b}.bin'
            i, j = np.nonzero((mx[0] * 1024).astype(int) == a)[0], np.nonzero((my[:, 0] * 1024).astype(int) == b)[0]
            if not fil.exists() or not len(i) or not len(j):
                continue
            mask = np.zeros((len(j) * f, len(i) * f), bool)
            for ring in json.loads(gzip.decompress(fil.read_bytes()))['ytor']:
                p = np.cumsum(np.array(ring).reshape(-1, 2), axis=0) / 4096
                px = ((((p[:, 0] + a) / 1024 * 360 - 180) - v) / (o - v) * w - i[0]) * f - 0.5
                py = ((n - np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (p[:, 1] + b) / 1024))))) / (n - s) * h - j[0]) * f - 0.5
                x0, y0 = max(0, int(px.min())), max(0, int(py.min()))
                x1, y1 = min(mask.shape[1], int(px.max()) + 2), min(mask.shape[0], int(py.max()) + 2)
                if x1 <= x0 or y1 <= y0:
                    continue
                # Varannan-regeln: en ö är en ring inne i en annan.
                bild = Image.new('1', (x1 - x0, y1 - y0))
                ImageDraw.Draw(bild).polygon(list(zip(px - x0, py - y0)), fill=1)
                mask[y0:y1, x0:x1] ^= np.asarray(bild)
            yta = np.ix_(j, i)
            ut[yta] = (mask.reshape(len(j), f, len(i), f).mean((1, 3)) * 255).round()
            kvar[yta] = False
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
    if kvar.mean() > 0.01:
        # Utanför terrängrutorna, till exempel långt in i Norge.
        klass = sorted({f'{WC_KLASS}ESA_WorldCover_10m_2021_v200_N{a // 3 * 3:02d}E{b // 3 * 3:03d}_Map.tif' for a in range(math.floor(s), math.ceil(n)) for b in range(math.floor(v), math.ceil(o))})
        wc = grovt(klass, ram, w, h, (80, 0))[0]
        ut[kvar] = (np.nan_to_num(wc, nan=1) * 255).astype(np.uint8)[kvar]
    return ut


def brickor(ram):
    """Arkivets brickor över området, till exempel 33WXQ. Norr om Abisko och öster om 18 grader är det zon 34."""
    import mgrs

    m, (v, s, o, n) = mgrs.MGRS(), ram
    lng = list(np.linspace(v + 0.01, o - 0.01, 24))
    # Brickorna närmast öster om en zongräns finns inte alltid i arkivet. Då täcker grannen väster om gränsen dem.
    lng += [g - 0.01 for g in range(math.ceil((v - 0.7) / 6) * 6, math.ceil(o), 6) if g <= o]
    return sorted({m.toMGRS(float(b), float(a), MGRSPrecision=0) for a in lng for b in np.linspace(s + 0.01, n - 0.01, 24)})


def i_manaden(bricka, ar, manad):
    svar = urllib.request.urlopen(f'{S2}?list-type=2&delimiter=/&prefix=sentinel-s2-l2a-cogs/{bricka[:2]}/{bricka[2]}/{bricka[3:]}/{ar}/{manad}/').read().decode()
    return re.findall(r'<CommonPrefixes><Prefix>([^<]+)', svar)


def klara_scener(bricka, antal=4):
    """De bästa bilderna av en bricka: minst moln och snö, och så att brickan täcks."""
    def betyg(p):
        try:
            e = json.loads(urllib.request.urlopen(f'{S2}{p}{p.split("/")[-2]}.json').read())['properties']
            return e['eo:cloud_cover'] + e.get('s2:cloud_shadow_percentage', 0) + 3 * e.get('s2:snow_ice_percentage', 0) + 0.3 * e.get('s2:nodata_pixel_percentage', 0), p
        except (OSError, KeyError, ValueError):
            return 999, p

    with ThreadPoolExecutor(24) as e:
        alla = [p for l in e.map(lambda am: i_manaden(bricka, *am), [(a, m) for a in AR for m in MANADER]) for p in l]
        svar = sorted(e.map(betyg, alla))[:antal]
    print(' ', bricka, [(round(b, 1), p.split('_')[-3]) for b, p in svar])
    return [p for _, p in svar]


def scener(bricka, dag):
    """Mapparna i arkivet för en bricka en viss dag. Samma dag kan ha flera bearbetningar."""
    return [p for p in i_manaden(bricka, int(dag[:4]), int(dag[4:6])) if dag in p]


def las(adress, ram, w, h, hur):
    with rasterio.open(f'/vsicurl/{S2}{adress}') as k, WarpedVRT(k, crs='EPSG:4326', transform=from_bounds(*ram, w, h), width=w, height=h, resampling=hur) as v:
        return v.read()


def ljusare(bild, ljus):
    """Bilderna är mörka. Färgerna i appen är inställda efter den här ljusheten."""
    return (np.minimum(1, bild / 255 * ljus) ** 0.6 * 255).astype(np.float32)


def satellit(ram, w, h, om, grund, hur=Resampling.average):
    """Bilden av området. grund är det som redan finns, med svart där det saknas, och nya bilder får samma färgton."""
    def hamta(p):
        bild = las(p + 'TCI.tif', ram, w, h, hur)
        klass = las(p + 'SCL.tif', ram, w // 4, h // 4, Resampling.nearest)[0]
        # Mörka sjöar har noll i någon färg, och är inte hål i bilden.
        bild = np.maximum(bild, Image.fromarray((klass > 0).astype(np.uint8)).resize((w, h), Image.NEAREST))
        moln = Image.fromarray(np.isin(klass, (3, 8, 9, 10)).astype(np.uint8) * 255)
        # Bara större moln, inte enstaka ljusa klippor.
        moln = moln.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.MaxFilter(9)).resize((w, h))
        return ljusare(bild, om.get('ljus', 1)), np.asarray(moln) > 0, np.repeat(np.repeat(klass, 4, 0), 4, 1)[:h, :w]

    alla = brickor(ram)
    if 'dagar' in om:
        jobb = [p for d in om['dagar'] for b in alla for p in scener(b, d)]
    else:
        per = [klara_scener(b) for b in alla]
        jobb = [l[i] for i in range(max(map(len, per))) for l in per if i < len(l)]
    with ThreadPoolExecutor(8) as e:
        svar = list(e.map(hamta, jobb))
    ut = grund.copy()
    kvar = ut.max(0) == 0
    for utan_moln in (True, False):
        for p, (bild, moln, klass) in zip(jobb, svar):
            vilka = kvar & (bild.min(0) > 0)
            if utan_moln:
                vilka &= ~moln
            # Växter och barmark som syns i båda säger hur mycket ljusare den ena är.
            bada = ~kvar & ~moln & np.isin(klass, (4, 5)) & (bild.min(0) > 0)
            lika = np.clip(np.median(ut[:, bada], 1) / np.median(bild[:, bada], 1), 0.7, 1.4) if bada.sum() > 20000 else np.ones(3)
            ut[:, vilka] = np.clip(bild[:, vilka] * lika[:, None], 1, 255)
            kvar &= ~vilka
            print(' ', p.split('/')[-2], f'{vilka.mean():.1%}', np.round(lika, 2))
    print('  saknas', f'{kvar.mean():.2%}')
    if kvar.mean() > 0.005:
        sys.exit('Satellitbilden täcker inte hela området, så inget sparas.')
    return ut


def i_bytes(v):
    """Vattnet i sexton steg, så att filerna blir mindre."""
    return (v >> 4) * 17


def packa(z, v):
    x = np.round(z * 2).astype(np.int32)
    gissning = np.zeros_like(x)
    gissning[1:, 1:] = x[1:, :-1] + x[:-1, 1:] - x[:-1, :-1]
    gissning[0, 1:], gissning[1:, 0] = x[0, :-1], x[:-1, 0]
    d = x - gissning
    d = ((d << 1) ^ (d >> 31)).astype(np.uint16)
    lager = [(d & 255).astype(np.uint8), (d >> 8).astype(np.uint8), i_bytes(v)]
    return gzip.compress(b''.join(a.tobytes() for a in lager), 9, mtime=0)


def utokad(ram, km):
    v, s, o, n = ram
    dx, dy = km / (111.32 * math.cos(math.radians((s + n) / 2))), km / 111.32
    return v - dx, s - dy, o + dx, n + dy


def grovt(adresser, ram, w, h, klasser=None, lager=1):
    """Många filer hopsatta till en liten ruta. Havet har inga filer. klasser ger andelen av dem i stället för värdet."""
    def las_en(adress):
        try:
            with rasterio.open(f'/vsicurl/{adress}') as k:
                steg = max(1, int(k.width / (k.bounds.right - k.bounds.left) * (ram[2] - ram[0]) / w / 1.5))
                d = k.read(list(range(1, lager + 1)), out_shape=(lager, k.height // steg, k.width // steg), resampling=Resampling.nearest if klasser else Resampling.average)
                return d, from_bounds(*k.bounds, d.shape[2], d.shape[1])
        except rasterio.errors.RasterioIOError:
            if finns(adress):
                raise
            return None

    with ThreadPoolExecutor(16) as e:
        bitar = [b for b in e.map(las_en, adresser) if b]
    ut = np.full((lager, h, w), np.nan, np.float32)
    for d, t in bitar:
        d = np.isin(d, klasser).astype(np.float32) if klasser else d.astype(np.float32)
        if lager > 1:
            d[:, (d == 0).all(0)] = np.nan
        for i in range(lager):
            ny = np.full((h, w), np.nan, np.float32)
            reproject(d[i], ny, src_transform=t, src_crs='EPSG:4326', dst_transform=from_bounds(*ram, w, h), dst_crs='EPSG:4326', resampling=Resampling.average, src_nodata=np.nan, dst_nodata=np.nan)
            ut[i] = np.where(np.isnan(ut[i]), ny, ut[i])
    return ut


def omland(rutor):
    """Rutorna i omlandet: höjderna, vattnet och bilden, med färger som stämmer med de skarpa rutorna."""
    b, h_, pw, ph = NIVAER[OMLAND]
    k0, r0, k1, r1 = (f(r[i] for r in rutor) for f, i in ((min, 0), (min, 1), (max, 0), (max, 1)))
    om = (k0 * b, r0 * h_, (k1 + 1) * b, (r1 + 1) * h_)
    w, h = (k1 - k0 + 1) * pw, (r1 - r0 + 1) * ph
    grader = [(a, b) for a in range(math.floor(om[1]), math.ceil(om[3])) for b in range(math.floor(om[0]), math.ceil(om[2]))]
    hojdfil = lambda a, b: f'Copernicus_DSM_COG_10_N{a:02d}_00_E{b:03d}_00_DEM'
    z = np.nan_to_num(grovt([f'{DEM}{hojdfil(a, b)}/{hojdfil(a, b)}.tif' for a, b in grader], om, w, h)[0]).clip(0)
    klassfiler = sorted({f'{WC_KLASS}ESA_WorldCover_10m_2021_v200_N{a // 3 * 3:02d}E{b // 3 * 3:03d}_Map.tif' for a, b in grader})
    vatten_ = grovt(klassfiler, om, w, h, (80, 0))[0]
    vatten_ = np.where(np.isnan(vatten_) | (z <= 0.5), 1, vatten_)
    stor = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((w * 2, h * 2), Image.Resampling.BILINEAR))
    bild = np.nan_to_num(grovt([f'{WC_BILD}N{a:02d}/ESA_WorldCover_10m_2021_v200_N{a:02d}E{b:03d}_S2RGBNIR.tif' for a, b in grader], om, w * 2, h * 2, lager=3))
    glaciar, hog, blott = stor(grovt(klassfiler, om, w, h, (70,))[0]), stor(z), stor(vatten_)
    glaciar = np.nan_to_num(glaciar)

    # Bilden är årets medelvärde och har snö långt in på våren. Där läggs färgen som marken har på samma höjd.
    ljus = bild.mean(0)
    sno = np.clip((ljus - 900) / 700, 0, 1) * (1 - np.clip(glaciar * 1.5, 0, 1))
    hojdsteg = np.arange(0, 2001, 100)
    if not FARGFIL.exists():
        FARGFIL.write_text(json.dumps(omlandsfarg(om, w * 2, h * 2, bild, hog, blott, sno, hojdsteg)), 'utf8')
    farg = json.loads(FARGFIL.read_text('utf8'))
    ut = np.zeros((h * 2, w * 2, 3), np.float32)
    for c in range(3):
        # Samma fördelning av ljust och mörkt som i de skarpa rutorna.
        ut[..., c] = np.interp(bild[c], farg['fran'][c], farg['till'][c])
        ut[..., c] += (np.interp(hog, hojdsteg, [f[c] for f in farg['hojd']]) - ut[..., c]) * sno
        ut[..., c] += (235 - ut[..., c]) * np.clip(glaciar * 1.5, 0, 1)
        ut[..., c] += (farg['sjo'][c] - ut[..., c]) * np.clip(blott * 1.4 - 0.2, 0, 1)
    ut = ut.clip(0, 255).astype(np.uint8)
    for k, r in rutor:
        x, y = (k - k0) * pw, (r1 - r) * ph
        skriv(OMLAND, (k, r), np.round(z[y : y + ph, x : x + pw] / 4) * 4, (vatten_[y : y + ph, x : x + pw] * 255).astype(np.uint8), Image.fromarray(ut[y * 2 : (y + ph) * 2, x * 2 : (x + pw) * 2]))


def omlandsfarg(om, w, h, bild, hog, blott, sno, hojdsteg):
    """Hur årsbildens färger blir de skarpa rutornas, räknat på rutorna som finns inom om."""
    facit, finns = np.zeros((h, w, 3), np.float32), np.zeros((h, w), bool)
    for k, r in rutor_i(0, om):
        if fil(0, (k, r), 'webp').exists():
            v, s, o, n = rutram(0, k, r)
            kol = [round((x - om[0]) / (om[2] - om[0]) * w) for x in (v, o)]
            rad = [round((om[3] - y) / (om[3] - om[1]) * h) for y in (n, s)]
            inne = (slice(*rad), slice(*kol))
            facit[inne] = np.asarray(Image.open(fil(0, (k, r), 'webp')).convert('RGB').resize((kol[1] - kol[0], rad[1] - rad[0]), Image.Resampling.BOX))
            finns[inne] = True
    land = finns & (blott < 0.2)
    lagst, kvant = np.percentile(hog[land], 2), np.linspace(0, 100, 41)
    farg = np.zeros((len(hojdsteg), 3), np.float32)
    for i, h_ in enumerate(hojdsteg):
        nara = land & (np.abs(hog - max(h_, lagst)) < 120)
        farg[i] = np.median(facit[nara], axis=0) if nara.sum() > 40 else farg[i - 1]
    barmark = land & (sno < 0.05)
    return {
        'fran': [(np.maximum.accumulate(np.percentile(bild[c][barmark], kvant) + np.arange(41) * 1e-3)).round(3).tolist() for c in range(3)],
        'till': [np.percentile(facit[..., c][barmark], kvant).round(1).tolist() for c in range(3)],
        'hojd': farg.round(1).tolist(),
        'sjo': [round(float(np.median(facit[..., c][finns & (blott > 0.9)])), 1) for c in range(3)],
    }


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


def overture(typ, ram, villkor, **kolumner):
    """Rader ur Overture Maps (OpenStreetMap) som rör ramen, med namnet och formen."""
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    import pyarrow.fs as fs
    import shapely

    f, (v, s, o, n) = pc.field, ram
    d = ds.dataset(f'overturemaps-us-west-2/release/{OVERTURE}/theme=base/type={typ}', filesystem=fs.S3FileSystem(anonymous=True, region='us-west-2'), format='parquet')
    inom = (f('bbox', 'xmin') < o) & (f('bbox', 'xmax') > v) & (f('bbox', 'ymin') < n) & (f('bbox', 'ymax') > s)
    rader = d.to_table(filter=inom & villkor(f), columns={'namn': f('names', 'primary'), 'form': f('geometry'), **{k: f(v) for k, v in kolumner.items()}}).to_pylist()
    return [{**r, 'namn': re.split(r' ?[/;] ?', r['namn'] or '')[0], 'form': shapely.from_wkb(r['form'])} for r in rader]


def namn(ram):
    """Alla toppar som har ett namn, den högsta först, och de största sjöarna ur public/osm/namn/karta. Höjden är 0 när den saknas."""
    v, s, o, n = ram
    lng_km = 111.32 * math.cos(math.radians((s + n) / 2))
    sjoar = {}
    for a in range(math.floor(v), math.floor(o) + 1):
        for b in range(math.floor(s * 2), math.floor(n * 2) + 1):
            fil = REPO / f'public/osm/namn/karta/{a}_{b}.json'
            for rad in json.loads(fil.read_text('utf8'))['sjoar'] if fil.exists() else []:
                if v <= rad[1] < o and s <= rad[2] < n and rad[3] > sjoar.get(rad[0], [0, 0, 0, 0])[3]:
                    sjoar[rad[0]] = rad

    def glesa(rader, km, antal):
        ut = []
        for r in sorted(rader, key=lambda r: -r[3]):
            if len(ut) < antal and all(math.hypot((r[1] - u[1]) * lng_km, (r[2] - u[2]) * 111.32) > km for u in ut):
                ut.append(r)
        return ut

    toppar = [
        [r['namn'], round(r['form'].x, 4), round(r['form'].y, 4), round(r['hojd'] or 0)]
        for r in overture('land', ram, lambda f: f('class').isin(['peak', 'hill']), hojd='elevation')
        if r['namn'] and r['form'].geom_type == 'Point' and v <= r['form'].x < o and s <= r['form'].y < n
    ]
    # Samma topp kan stå två gånger, och då räcker den högsta.
    enkla = []
    for t in sorted(toppar, key=lambda t: (-t[3], t[0])):
        if not any(u[0] == t[0] and math.hypot((t[1] - u[1]) * lng_km, (t[2] - u[2]) * 111.32) < 2 for u in enkla):
            enkla.append(t)
    return {'toppar': enkla, 'sjoar': glesa(sjoar.values(), 2, 50)}


def vattendrag(ruta, rutor):
    """
    Älvarna, jokkarna och bäckarna i en ruta på nivå 2, uppdelade på rutorna på nivå 1. Varje rad är
    [storlek, namn, longitud, latitud, steg, steg ...] i tiotusendels grader. Storleken är 3 för älvar och stora jokkar, 2 för
    de större bäckarna och 1 för resten.
    """
    import shapely
    from shapely import affinity

    v, s, o, n = rutram(2, *ruta)
    k = math.cos(math.radians((s + n) / 2))
    # Lite utanför, så att det som rinner in också räknas.
    rader = [r for r in overture('water', (v - 0.3, s - 0.15, o + 0.3, n + 0.15), lambda f: f('class').isin(['river', 'stream']), klass='class') if r['form'].geom_type == 'LineString']
    vid = {}
    for i, r in enumerate(rader):
        r['plan'] = affinity.scale(r['form'], xfact=k * 111.32, yfact=111.32, origin=(0, 0))
        r['punkter'] = [(round(x, 6), round(y, 6)) for x, y in r['form'].coords]
        for p in set(r['punkter']):
            vid.setdefault(p, []).append(i)
    # Linjerna går medströms. Ett vattendrag är så stort som allt som rinner ut i det.
    till = {i: [j for j in vid[r['punkter'][-1]] if j != i and rader[j]['punkter'][-1] != r['punkter'][-1]] for i, r in enumerate(rader)}
    summa = [0.0] * len(rader)
    for i, r in enumerate(rader):
        sedda, ko = {i}, [i]
        while ko:
            j = ko.pop()
            summa[j] += r['plan'].length
            nya = [x for x in till[j] if x not in sedda]
            sedda.update(nya)
            ko += nya
    ut = {q: [] for q in rutor}
    for r, km in zip(rader, summa):
        storlek = 3 if r['klass'] == 'river' else 2 if km > 12 or (r['namn'] and km > 4) else 1
        linje = affinity.scale(r['plan'].simplify(0.015), xfact=1 / (k * 111.32), yfact=1 / 111.32, origin=(0, 0))
        for q in rutor:
            bitar = shapely.intersection(linje, shapely.box(*rutram(1, *q)))
            for bit in shapely.get_parts(bitar):
                if bit.geom_type != 'LineString' or bit.is_empty:
                    continue
                p = [(round(x * 1e4), round(y * 1e4)) for x, y in bit.coords]
                p = [a for i, a in enumerate(p) if i == 0 or a != p[i - 1]]
                if len(p) > 1:
                    ut[q].append([storlek, r['namn'], *p[0], *(d for a, b in zip(p, p[1:]) for d in (b[0] - a[0], b[1] - a[1]))])
    return {q: sorted(l, key=lambda l: -l[0]) for q, l in ut.items()}


def skarpa(mapp, nyckel, om_igen):
    """De skarpa rutorna i ett område som inte redan finns."""
    om = OMRADEN[nyckel]
    alla = rutor_i(0, om['ram'])
    nya = [r for r in alla if om_igen or not fil(0, r, 'bin').exists()]
    if not nya:
        return
    b, h_, pw, ph = NIVAER[0]
    k0, r0, k1, r1 = (f(r[i] for r in alla) for f, i in ((min, 0), (min, 1), (max, 0), (max, 1)))
    ram, w, h = (k0 * b, r0 * h_, (k1 + 1) * b, (r1 + 1) * h_), (k1 - k0 + 1) * pw, (r1 - r0 + 1) * ph
    plats = lambda r: ((r[0] - k0) * pw, (r1 - r[1]) * ph)
    ra = mapp / f'{nyckel}-rutor.png'
    if not ra.exists():
        grund = np.zeros((3, h * 2, w * 2), np.float32)
        for r in set(alla) - set(nya):
            x, y = plats(r)
            grund[:, y * 2 : (y + ph) * 2, x * 2 : (x + pw) * 2] = np.asarray(Image.open(fil(0, r, 'webp')).convert('RGB')).transpose(2, 0, 1).clip(1)
        bild = satellit(ram, w * 2, h * 2, om, grund)
        Image.fromarray(bild.round().astype(np.uint8).transpose(1, 2, 0)).save(ra)
    bild = np.asarray(Image.open(ra))
    z, v = hojder(ram, w, h), vatten(ram, w, h)
    for r in nya:
        x, y = plats(r)
        skriv(0, r, z[y : y + ph, x : x + pw], v[y : y + ph, x : x + pw], Image.fromarray(bild[y * 2 : (y + ph) * 2, x * 2 : (x + pw) * 2]))


def skarpbild(nyckel, om_igen):
    """Bilderna i full skärpa, tio meter per bildpunkt. De hämtas när kartan redan visas, fyra filer per ruta på nivå 0."""
    (UT / 'skarp').mkdir(exist_ok=True)
    b, h_, pw, ph = NIVAER[0]
    w, h = pw * 6, ph * 6

    def gor(ruta):
        k, r = ruta
        filer = [UT / 'skarp' / f'{k * 2 + i}_{r * 2 + j}.webp' for j in (0, 1) for i in (0, 1)]
        if not fil(0, (k, r), 'webp').exists() or (not om_igen and all(f.exists() for f in filer)):
            return
        print('skarp', k, r, flush=True)
        bild = satellit(rutram(0, k, r), w, h, OMRADEN[nyckel], np.zeros((3, h, w), np.float32), Resampling.cubic)
        # Färgerna följer bilden som redan visas, så att det bara är skärpan som ändras när den skarpa kommer.
        grov = np.asarray(Image.open(fil(0, (k, r), 'webp')).convert('RGB').resize((w, h), Image.BICUBIC), np.float32).transpose(2, 0, 1)
        skillnad = Image.fromarray((np.clip(grov - bild, -127, 127) + 127.5).astype(np.uint8).transpose(1, 2, 0)).resize((w // 8, h // 8), Image.BOX)
        skillnad = np.asarray(skillnad.filter(ImageFilter.GaussianBlur(4)).resize((w, h), Image.BICUBIC), np.float32).transpose(2, 0, 1) - 127
        bild = np.clip(bild + skillnad, 0, 255).round().astype(np.uint8).transpose(1, 2, 0)
        for n, f in enumerate(filer):
            x, y = n % 2 * w // 2, (1 - n // 2) * h // 2
            Image.fromarray(bild[y : y + h // 2, x : x + w // 2]).save(f, 'webp', quality=50, method=6)

    with ThreadPoolExecutor(3) as e:
        list(e.map(gor, rutor_i(0, OMRADEN[nyckel]['ram'])))


def grova(n, ruta):
    """En ruta på nivå 1 eller 2, med bilden ur de finare rutorna och omlandet där de saknas."""
    _, _, w, h = NIVAER[n]
    ram = v, s, o, no = rutram(n, *ruta)
    bild = Image.new('RGB', (w * 2, h * 2))
    for m in (OMLAND, n - 1):
        for r in rutor_i(m, ram):
            if not fil(m, r, 'webp').exists():
                continue
            a, b, c, d = rutram(m, *r)
            x, y, x2, y2 = (round(t) for t in ((a - v) / (o - v) * w * 2, (no - d) / (no - s) * h * 2, (c - v) / (o - v) * w * 2, (no - b) / (no - s) * h * 2))
            bild.paste(Image.open(fil(m, r, 'webp')).convert('RGB').resize((x2 - x, y2 - y), Image.Resampling.LANCZOS), (x, y))
    skriv(n, ruta, hojder(ram, w, h), vatten(ram, w, h), bild)


def nytt_vatten(n, ruta):
    """Byter bara vattnet i en ruta som finns, och låter höjderna och bilden vara."""
    w, h = NIVAER[n][2:]
    gammal = gzip.decompress(fil(n, ruta, 'bin').read_bytes())
    ny = gammal[: 2 * w * h] + i_bytes(vatten(rutram(n, *ruta), w, h)).tobytes()
    if ny != gammal:
        fil(n, ruta, 'bin').write_bytes(gzip.compress(ny, 9, mtime=0))


def packa_upp(data, w, h):
    lager = np.frombuffer(gzip.decompress(data), np.uint8).reshape(3, h, w).astype(np.int64)
    d = lager[0] | lager[1] << 8
    return ((d >> 1) ^ -(d & 1)).cumsum(0).cumsum(1) / 2


def prova():
    """Letar efter fel i rutorna: rutor som saknas, hål i höjderna, svarta bilder och skarvar mot grannen."""
    fel = []
    for n, (_, _, w, h) in enumerate(NIVAER):
        kanter = {}
        for p in sorted((UT / str(n)).glob('*.bin')):
            k, r = map(int, p.stem.split('_'))
            z, bild = packa_upp(p.read_bytes(), w, h), np.asarray(Image.open(p.with_suffix('.webp')).convert('RGB'))
            if bild.shape != (h * 2, w * 2, 3):
                fel.append(f'{n}/{p.stem}: bilden har fel storlek')
            if z.min() < -20 or z.max() > 2600:
                fel.append(f'{n}/{p.stem}: höjderna går från {z.min():.0f} till {z.max():.0f} meter')
            if (bild.max(2) < 4).mean() > 0.01:
                fel.append(f'{n}/{p.stem}: {(bild.max(2) < 4).mean():.0%} av bilden är svart')
            if n < OMLAND and any(not fil(OMLAND, q, 'bin').exists() for q in rutor_i(OMLAND, rutram(n, k, r))):
                fel.append(f'{n}/{p.stem}: omlandet saknas')
            if n == 0 and any(not fil(m, q, 'bin').exists() for m in (1, 2) for q in rutor_i(m, rutram(0, k, r))):
                fel.append(f'0/{p.stem}: en grövre ruta saknas')
            kanter[k, r] = z[:, 0], z[:, -1], bild[:, :8].mean(), bild[:, -8:].mean()
        for (k, r), (vast, _, ljus, _) in kanter.items():
            if (k - 1, r) in kanter:
                _, ost, _, ljus2 = kanter[k - 1, r]
                if np.median(np.abs(vast - ost)) > 40 * 2**n or abs(ljus - ljus2) > 25:
                    fel.append(f'{n}/{k}_{r}: syns som en skarv mot rutan väster om')
        print('nivå', n, len(kanter), 'rutor', f"{sum(f.stat().st_size for f in (UT / str(n)).iterdir()) / 1e6:.1f} MB")
    print(*(fel or ['Allt ser rätt ut']), sep='\n')
    return not fel


def index():
    """Rutorna som finns, med ett kort märke för innehållet, så att telefonen hämtar en ny när rutan har ändrats."""
    ut = {}
    marke = lambda filer: hashlib.sha1(b''.join(f.read_bytes() for f in filer)).hexdigest()[:6]
    for n in range(len(NIVAER)):
        ut[str(n)] = {p.stem: marke([p, p.with_suffix('.webp')]) for p in sorted((UT / str(n)).glob('*.bin'))}
    skarpa_rutor = {tuple(int(d) // 2 for d in p.stem.split('_')) for p in (UT / 'skarp').glob('*.webp')}
    ut['skarp'] = {f'{k}_{r}': marke([UT / 'skarp' / f'{k * 2 + i}_{r * 2 + j}.webp' for j in (0, 1) for i in (0, 1)]) for k, r in sorted(skarpa_rutor)}
    for mapp in ('namn', 'vatten'):
        ut[mapp] = {p.stem: marke([p]) for p in sorted((UT / mapp).glob('*.json'))}
    INDEX.write_text(json.dumps(ut, indent=1) + '\n', 'utf8')


def skriv_json(mapp, ruta, innehall):
    (UT / mapp).mkdir(parents=True, exist_ok=True)
    (UT / mapp / f'{ruta[0]}_{ruta[1]}.json').write_text(json.dumps({'kalla': '© OpenStreetMap', 'licens': 'ODbL 1.0', **innehall}, ensure_ascii=False, separators=(',', ':')), 'utf8')


def main():
    if '--prova' in sys.argv:
        sys.exit(0 if prova() else 1)
    if '--vatten' in sys.argv:
        for n in range(OMLAND):
            for f in sorted((UT / str(n)).glob('*.bin')):
                nytt_vatten(n, tuple(map(int, f.stem.split('_'))))
        index()
        sys.exit(0 if prova() else 1)
    om_igen = '--om' in sys.argv
    mapp, *nycklar = [a for a in sys.argv[1:] if a[0] != '-']
    mapp = Path(mapp)
    mapp.mkdir(parents=True, exist_ok=True)
    if '--skarpt' in sys.argv:
        for nyckel in nycklar:
            skarpbild(nyckel, om_igen)
        index()
        return
    for nyckel in nycklar:
        print(nyckel, flush=True)
        skarpa(mapp, nyckel, om_igen)
    for nyckel in nycklar:
        ram = OMRADEN[nyckel]['ram']
        # Hela bältet görs om, så att färgerna räknas lika, men rutor som finns skrivs bara om med --om.
        rutor = [r for r in rutor_i(OMLAND, utokad(ram, OMLAND_KM)) if om_igen or not fil(OMLAND, r, 'bin').exists()]
        if rutor:
            omland(rutor)
        for n in (1, 2):
            for r in rutor_i(n, ram):
                grova(n, r)
        # Namnen och vattendragen tar bara några sekunder, och görs alltid om.
        for r in rutor_i(2, ram):
            rr = rutram(2, *r)
            skriv_json('namn', r, {**namn(rr), **overfarter(rr)})
            for q, vatten_ in vattendrag(r, [q for q in rutor_i(1, rr) if fil(1, q, 'bin').exists()]).items():
                skriv_json('vatten', q, {'vatten': vatten_})
        print(nyckel, 'klart', flush=True)
    index()
    sys.exit(0 if prova() else 1)


if __name__ == '__main__':
    main()
