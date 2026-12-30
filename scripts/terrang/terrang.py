"""Höjder längs lederna och terrängkartan, ur Copernicus DEM GLO-30.

    pip install numpy scipy pillow tifffile imagecodecs
    npm run ledhojder -- punkter <mapp>
    python scripts/terrang/terrang.py <mapp>
    npm run ledhojder -- skriv <mapp>

Hämtar höjdrutorna och Copernicus karta över sjöar, åar och hav (ungefär 5 GB, men högst fyra åt gången på disken), skriver <mapp>/hojder.json och gör om
public/terrang. Terrängkartan är gråskala: vatten är 0 och land 100 till 255, och appen sätter färgerna.
Arbetsgången och licensen står i docs/kartlager.md. Med rita sist görs bara kartrutorna om, ur det som redan är hämtat.
Med nat sist görs bara höjderna för alla leder i rutorna (<mapp>/nathojder.json), utan terrängkartan. Med leder sist
görs bara höjderna för lederna i punkter.json (<mapp>/hojder.json), till exempel dem som ledhojder punkter <mapp> nya tog med.
"""
import json, math, os, shutil, sys, tempfile, urllib.error, urllib.request
from collections import defaultdict
from multiprocessing import Pool
import numpy as np
import tifffile
from PIL import Image
from scipy.ndimage import binary_opening, gaussian_filter, label, map_coordinates, uniform_filter

MAPP = sys.argv[1]
UT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'terrang')
VAST, OST, SYD, NORR = 4, 32, 54, 72
NLAT, NLNG = 3600, 1800  # mosaikens rutor per grad
HINK = 'https://copernicus-dem-30m.s3.amazonaws.com'
RUTA = 512
LAGST, HELA, HOGST = 4, 8, 10  # hela landet till och med HELA, runt lederna däröver
NARA_KM = {9: 13, 10: 5}
MINSTA = 5  # så många gånger halveras mosaiken som mest


def mosaik(namn, typ, form, lage='r+'):
    return np.memmap(os.path.join(MAPP, namn), typ, lage, shape=form)


FORM = ((NORR - SYD) * NLAT, (OST - VAST) * NLNG)


def hamta(adress, fil):
    for forsok in range(4):
        try:
            with urllib.request.urlopen(adress, timeout=60) as r, open(fil, 'wb') as f:
                shutil.copyfileobj(r, f)
            return True
        except urllib.error.HTTPError as e:
            if e.code == 404:  # bara hav
                return False
            if forsok == 3:
                raise
        except OSError:
            if forsok == 3:
                raise


def i_bredd(a):
    """Raderna i mosaikens bredd. Söder om 60 grader är rutorna 2400 breda, och annars 1800."""
    b = a.shape[1]
    if b == NLNG:
        return a
    x = (np.arange(NLNG) + .5) * b / NLNG - .5
    v = np.clip(np.floor(x).astype(int), 0, b - 2)
    t = np.clip(x - v, 0, 1).astype(np.float32)
    return a[:, v] * (1 - t) + a[:, v + 1] * t


def hojdruta(arg):
    """Hämtar en ruta på en grad, lägger den i mosaiken och läser höjden för ledernas punkter i den."""
    lat, lng, punkter, med_mosaik = arg
    n = f'Copernicus_DSM_COG_10_N{lat:02d}_00_E{lng:03d}_00_DEM'
    fd, fil = tempfile.mkstemp(suffix='.tif', dir=MAPP)
    os.close(fd)
    try:
        if not hamta(f'{HINK}/{n}/{n}.tif', fil):
            return False, [(i, 0.0, 1.0) for i, _, _ in punkter]
        z = tifffile.imread(fil).astype(np.float32)
        # 1 är hav, 2 sjö och 3 å.
        yta = tifffile.imread(fil).astype(np.float32) > 0 if med_mosaik and hamta(f'{HINK}/{n}/AUXFILES/{n[:-3]}WBM.tif', fil) else None
    finally:
        os.remove(fil)
    h, b = z.shape
    # Var lederna går över vatten räknas ur de helt plana ytorna, eftersom kartan över vatten också har med åar.
    ojamn = uniform_filter(np.abs(z - np.roll(z, 1, 1)) + np.abs(z - np.roll(z, 1, 0)), 5)
    vatten = binary_opening(ojamn < .02, iterations=2)
    nr, _ = label(vatten)
    antal = np.bincount(nr.ravel())
    antal[0] = 0
    vatten = (antal > 80)[nr].astype(np.float32)
    svar = []
    if punkter:
        i, x, y = zip(*punkter)
        lagen = [(lat + 1 - np.array(y)) * h - .5, (np.array(x) - lng) * b - .5]
        svar = list(zip(i, map_coordinates(z, lagen, order=1, mode='nearest').tolist(), map_coordinates(vatten, lagen, order=1, mode='nearest').tolist()))
    if not med_mosaik:
        return True, svar
    vatten = i_bredd(vatten if yta is None else yta.astype(np.float32))
    z = i_bredd(z)
    r, k = (NORR - 1 - lat) * NLAT, (lng - VAST) * NLNG
    mosaik('hojd.dat', np.int16, FORM)[r:r + NLAT, k:k + NLNG] = np.round(z * 10)
    mosaik('vatten.dat', np.uint8, FORM)[r:r + NLAT, k:k + NLNG] = np.round(vatten * 255)
    return True, svar


def gra(z, x, y):
    """En kartruta i web mercator som gråskala, eller None när den bara är hav."""
    steg = min(MINSTA, HOGST - z)  # halverad mosaik per zoomnivå, så att små rutor inte blir korniga
    f, kant = 2 ** steg, 8
    n = RUTA * 2 ** z
    px = (np.arange(-kant, RUTA + kant) + .5 + x * RUTA) / n
    py = (np.arange(-kant, RUTA + kant) + .5 + y * RUTA) / n
    lng = px * 360 - 180
    lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * py))))
    if lat[0] < SYD or lat[-1] > NORR or lng[-1] < VAST or lng[0] > OST:
        return None
    form = (FORM[0] // f, FORM[1] // f)
    r, k = (NORR - lat) * NLAT / f - .5, (lng - VAST) * NLNG / f - .5
    r0, r1 = max(0, int(r[0]) - 1), min(form[0], int(r[-1]) + 3)
    k0, k1 = max(0, int(k[0]) - 1), min(form[1], int(k[-1]) + 3)
    if r1 <= r0 or k1 <= k0:
        return None
    H = np.asarray(mosaik(f'hojd{steg}.dat' if steg else 'hojd.dat', np.int16, form, 'r')[r0:r1, k0:k1], np.float32) / 10
    V = np.asarray(mosaik(f'vatten{steg}.dat' if steg else 'vatten.dat', np.uint8, form, 'r')[r0:r1, k0:k1], np.float32) / 255
    R, K = np.meshgrid(r - r0, k - k0, indexing='ij')
    hojd = map_coordinates(H, [R, K], order=1, mode='constant', cval=0)
    vatten = map_coordinates(V, [R, K], order=1, mode='constant', cval=1)
    if vatten.min() > .5:
        return None
    m = 40075016 * math.cos(math.radians(lat.mean())) / n
    dy, dx = np.gradient(gaussian_filter(hojd, .8), m)
    # Lutningen överdrivs mer ju längre ut man zoomar, annars blir fjällen platta.
    lut = np.arctan(1.7 * 1.35 ** max(0, 9 - z) * np.hypot(dx, dy))
    ljus = math.radians(45)
    # Ljuset kommer från nordväst.
    vinkel = np.arctan2(dy, -dx) - math.radians(135)
    s = np.clip(math.sin(ljus) * np.cos(lut) + math.cos(ljus) * np.sin(lut) * np.cos(vinkel), 0, 1) - math.sin(ljus)
    v = np.interp(hojd, [0, 400, 900, 1500, 2300], [.80, .83, .90, .96, 1.])
    v = np.where(s < 0, v * (1 + s * .62), v + (1 - v) * s * 2.2)

    def kurvor(ekv, bredd, styrka):
        q = gaussian_filter(hojd, 1.4) / ekv
        g = np.hypot(*np.gradient(q))
        a = np.clip(bredd - np.abs(q - np.round(q)) / np.maximum(g, 1e-6), 0, 1)
        a[(g > .5) | (hojd < 5)] = 0
        return 1 - a * styrka

    if z > HELA:
        v = v * kurvor(100, .9, .16)
    if z >= HELA:
        v = v * kurvor(500, 1.1, .2)
    bild = (100 + 155 * np.clip((v - .3) / .7, 0, 1)) * (1 - np.clip(vatten * 1.4 - .2, 0, 1))
    return np.clip(bild[kant:-kant, kant:-kant], 0, 255).round().astype(np.uint8)


def rita(arg):
    z, x, y = arg
    b = gra(z, x, y)
    if b is None:
        return None
    mapp = os.path.join(UT, str(z), str(x))
    os.makedirs(mapp, exist_ok=True)
    fil = os.path.join(mapp, f'{y}.webp')
    Image.fromarray(b, 'L').save(fil, quality=48, method=5)
    return z, x, y, os.path.getsize(fil)


def halvera(steg):
    f = 2 ** steg
    for namn, typ in (('hojd', np.int16), ('vatten', np.uint8)):
        a = mosaik(f'{namn}{steg - 1 if steg > 1 else ""}.dat', typ, (FORM[0] * 2 // f, FORM[1] * 2 // f), 'r')
        b = mosaik(f'{namn}{steg}.dat', typ, (FORM[0] // f, FORM[1] // f), 'w+')
        for r in range(0, b.shape[0], 900):
            d = np.asarray(a[2 * r:2 * min(r + 900, b.shape[0])], np.float32)  # en udda sista rad hoppas över
            b[r:r + 900] = d.reshape(d.shape[0] // 2, 2, -1, 2).mean((1, 3)).round()


def ruta(z, lng, lat):
    s = math.sin(math.radians(lat))
    return int((lng + 180) / 360 * 2 ** z), int((.5 - math.log((1 + s) / (1 - s)) / 4 / math.pi) * 2 ** z)


def jamna(h):
    """Ett glidande medel över 250 meter tar bort brus och träd, och sedan sparas var 100:e meter."""
    j = np.convolve(np.pad(h, 2, mode='edge'), np.ones(5) / 5, 'valid')
    return [round(float(x), 1) for x in j[::2]]


def over_vatten(v):
    """Bitarna över vatten som är minst 300 meter, som [från, till] i steg om 100 meter. Där går en båt och ingen stig."""
    ut, start = [], None
    for i, a in enumerate([*(v > .5), False]):
        if a and start is None:
            start = i
        elif not a and start is not None:
            if i - start >= 6:
                ut.append([start // 2, i // 2])
            start = None
    return ut


if __name__ == '__main__':
    data = json.load(open(os.path.join(MAPP, 'punkter.json'), encoding='utf8'))
    leder = data['leder']
    if 'rita' not in sys.argv:
        bara_leder = 'leder' in sys.argv
        bara_nat = 'nat' in sys.argv or bara_leder
        for namn, typ in () if bara_nat else (('hojd', np.int16), ('vatten', np.uint8)):
            m = mosaik(f'{namn}.dat', typ, FORM, 'w+')
            if namn == 'vatten':
                m[:] = 255
            m.flush()
        # Lederna som går att dela på dagar, och sedan alla bitar i kartans rutor.
        linjer = [l['punkter'] for l in leder] + data['nat']
        i_ruta = defaultdict(list)
        for i, punkter in enumerate(linjer):
            for j, (x, y) in enumerate(punkter):
                i_ruta[math.floor(y), math.floor(x)].append(((i, j), x, y))
        hojder = [np.zeros(len(p)) for p in linjer]
        vatten = [np.zeros(len(p)) for p in linjer]
        jobb = [(a, b, i_ruta.get((a, b), []), not bara_nat) for a in range(SYD, NORR) for b in range(VAST, OST) if not bara_nat or (a, b) in i_ruta]
        antal = 0
        with Pool(os.cpu_count()) as p:
            for n, (fanns, varden) in enumerate(p.imap_unordered(hojdruta, jobb)):
                antal += fanns
                for (i, j), h, v in varden:
                    hojder[i][j] = h
                    vatten[i][j] = v
                if n % 50 == 0:
                    print(n, 'av', len(jobb), flush=True)
        if not bara_nat or bara_leder:
            ut = [{'led': l['led'], 'langd': l['langd'], 'hojder': jamna(h)} for l, h in zip(leder, hojder)]
            json.dump(ut, open(os.path.join(MAPP, 'hojder.json'), 'w', encoding='utf8'), ensure_ascii=False)
        if bara_leder:
            print(len(leder), 'leder', flush=True)
            sys.exit()
        nat = [{'hojder': jamna(h), 'vatten': over_vatten(v)} for h, v in zip(hojder[len(leder):], vatten[len(leder):])]
        json.dump(nat, open(os.path.join(MAPP, 'nathojder.json'), 'w', encoding='utf8'))
        print(antal, 'höjdrutor,', len(leder), 'leder,', len(nat), 'bitar', flush=True)
        if bara_nat:
            sys.exit()
    for s in range(1, MINSTA + 1):
        halvera(s)
    shutil.rmtree(UT, ignore_errors=True)
    jobb = []
    for z in range(LAGST, HELA + 1):
        (x0, y0), (x1, y1) = ruta(z, VAST, NORR - .01), ruta(z, OST, SYD)
        jobb += [(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    nara = set()
    for z, km in NARA_KM.items():
        for lng, lat in data['narhet']:
            dy, dx = km / 111.3, km / 111.3 / math.cos(math.radians(lat))
            (x0, y0), (x1, y1) = ruta(z, lng - dx, lat + dy), ruta(z, lng + dx, lat - dy)
            nara |= {(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}
    with Pool(os.cpu_count()) as p:
        klara = [r for r in p.imap_unordered(rita, jobb + sorted(nara), chunksize=4) if r]
    finns = defaultdict(list)
    for z, x, y, _ in sorted(klara):
        finns[str(z)].append(f'{x}/{y}')
    json.dump({'kalla': 'Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved', 'rutor': finns},
              open(os.path.join(UT, 'index.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    for z in finns:
        print(z, len(finns[z]), 'rutor', round(sum(s for a, _, _, s in klara if str(a) == z) / 1e6, 1), 'MB', flush=True)
