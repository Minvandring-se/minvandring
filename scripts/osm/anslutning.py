"""Hur man tar sig till lederna: bilvägar, parkeringar, hållplatser, stationer och båtar, ur Overture Maps
(data från OpenStreetMap, ODbL). Parkeringar som saknas där kommer från Naturvårdsverkets öppna data (CC0).

    pip install pyarrow shapely numpy pyproj
    python scripts/osm/anslutning.py <mapp> [2026-12-16.0]

<mapp> ligger utanför repot. Det som hämtas sparas där, så att en ny körning bara räknar om. Skriver
public/osm/anslutning/<ruta>.json och <ruta>-sma.json (små vägar), i samma rutor som lederna. Körs efter npm run kartlager och npm run slingor.
Arbetsgången och vad som är med står i docs/kartlager.md.
"""
import collections, glob, json, math, os, shutil, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from itertools import repeat
import numpy as np
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import pyarrow.parquet as pq
import shapely
from pyproj import Transformer
from shapely import STRtree

MAPP = sys.argv[1]
UTGAVA = sys.argv[2] if len(sys.argv) > 2 else '2026-12-16.0'
OSM = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'osm')
UT = os.path.join(OSM, 'anslutning')

# Så nära en led ligger det som visas, i meter. Vid ledens ände får det ligga längre bort.
VID_LED = {'parkering': 400, 'buss': 400, 'tag': 1500, 'bat': 1500}
VID_ANDE = {'parkering': 1500, 'buss': 1500, 'tag': 3000, 'bat': 3000}
# Två märken av samma sort som ligger närmare varandra än så blir ett, i meter.
ISAR = {'parkering': 250, 'buss': 300, 'tag': 300, 'bat': 300}
SMAVAG_M = 4000   # små vägar visas så långt från lederna
INFART_M = 400    # infarter och gator bara vid en parkering som är med
BAT_M = 3000
SORT = {'parking': 'parkering', 'bus_stop': 'buss', 'bus_station': 'buss', 'railway_station': 'tag', 'railway_halt': 'tag', 'ferry_terminal': 'bat'}
# 1 är de stora vägarna, 2 de mellanstora och 3 de små, som visas först när man har zoomat in.
KLASS = {'motorway': 1, 'trunk': 1, 'primary': 1, 'secondary': 2, 'tertiary': 2, 'unclassified': 3, 'residential': 3, 'living_street': 3, 'service': 3}
BAT = 4

falt = pc.field


def hamta(fil, tema, villkor, ram, kolumner):
    fil = os.path.join(MAPP, f'{UTGAVA}-{fil}.parquet')
    if not os.path.exists(fil):
        s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')
        x0, y0, x1, y1 = ram
        ruta = (falt('bbox', 'xmin') > x0) & (falt('bbox', 'xmin') <= x1) & (falt('bbox', 'ymin') > y0) & (falt('bbox', 'ymin') <= y1)
        t = ds.dataset(f'overturemaps-us-west-2/release/{UTGAVA}/theme={tema}', filesystem=s3, format='parquet').to_table(columns=kolumner, filter=ruta & villkor)
        pq.write_table(t, fil + '.tmp')
        os.replace(fil + '.tmp', fil)
    return fil


NATURVARD = 'https://geodata.naturvardsverket.se/nedladdning/friluftsliv/Anordningar.geojson'


def naturvards():
    """Parkeringarna vid naturreservat och nationalparker. De med sämre läge än 100 meter är inte med."""
    fil = os.path.join(MAPP, 'naturvardsverket-anordningar.geojson')
    if not os.path.exists(fil):
        urllib.request.urlretrieve(NATURVARD, fil + '.tmp')
        os.replace(fil + '.tmp', fil)
    till = Transformer.from_crs(3006, 4326, always_xy=True).transform
    ut = []
    for f in json.load(open(fil, encoding='utf8'))['features']:
        e = f['properties']
        if e['TYP'] == 'Parkering' and e['GEOMETRIKVALITET'] not in ('>100-200 meter', '>200 meter'):
            # Ett eget namn är sällsynt, och annars säger reservatet vilken parkering det är.
            omrade = (e['SKYDDATOMRADE'] or '').split(' (')[0].strip()
            ut.append({'klass': 'parking', 'namn': omrade or None, 'taggar': [('naturvard', 'yes')], 'form': shapely.Point(till(*f['geometry']['coordinates'][:2])).wkb})
    return ut


def packa_upp(tal):
    return np.cumsum(np.array(tal, dtype=np.int64).reshape(-1, 2), axis=0) / 1e5


def meter(g):
    """Grader till meter, ungefär. Räcker för avstånd på några kilometer."""
    return shapely.transform(g, lambda p: np.column_stack([p[:, 0] * 111320 * np.cos(np.radians(p[:, 1])), p[:, 1] * 111320]))


def lederna():
    linjer = []
    for fil in glob.glob(os.path.join(OSM, 'rutor', '*.json')) + glob.glob(os.path.join(OSM, 'slingor', '*.json')):
        for _, delar in json.load(open(fil, encoding='utf8'))['linjer']:
            linjer += [shapely.LineString(packa_upp(d)) for d in delar if len(d) >= 4]
    return linjer


def andarna(linjer):
    """Där en led börjar eller slutar: en ände som ingen annan led går vidare från."""
    antal = collections.Counter(p for l in linjer for p in (l.coords[0], l.coords[-1]))
    alla = [shapely.Point(p) for p, n in antal.items() if n == 1]
    m = meter(np.array(alla))
    trad = STRtree(meter(np.array(linjer)))
    nara = collections.Counter(trad.query(m, predicate='dwithin', distance=30)[0].tolist())
    return [p for i, p in enumerate(alla) if nara[i] == 1]


def stangd(hinder):
    """Vägen är stängd för vanliga bilar, till exempel privat, hela sträckan och alltid."""
    for a in hinder or []:
        n = a['when'] or {}
        if a['access_type'] == 'denied' and not a['between'] and not n.get('during') and not n.get('heading') and not n.get('vehicle') and not n.get('using') and not n.get('recognized') and (not n.get('mode') or {'car', 'motor_vehicle', 'vehicle'} & set(n['mode'])):
            return True
    return False


def platserna(rader, linjer, andar):
    led, ande = STRtree(meter(np.array(linjer))), STRtree(meter(np.array(andar)))
    valda = collections.defaultdict(list)
    for r in rader:
        t = dict(r['taggar'] or [])
        if t.get('access') in ('private', 'no', 'customers', 'permit', 'residents', 'employees', 'delivery', 'military') or t.get('parking') in ('underground', 'multi-storey', 'street_side', 'lane', 'carports', 'garage_boxes', 'rooftop', 'on_kerb', 'half_on_kerb') or t.get('railway') in ('abandoned', 'disused', 'razed') or t.get('disused') == 'yes' or t.get('subway') == 'yes' or t.get('station') in ('subway', 'funicular') or t.get('railway:traffic_mode') == 'freight' or t.get('hgv') == 'only' or t.get('hgv') == 'designated':
            continue
        sort = SORT[r['klass']]
        p = shapely.from_wkb(r['form']).centroid
        m = meter(p)
        if led.query(m, predicate='dwithin', distance=VID_LED[sort]).size or ande.query(m, predicate='dwithin', distance=VID_ANDE[sort]).size:
            valda[sort].append((p, m, r['namn'], t))
    ut = []
    for sort, lista in valda.items():
        # Den med namn och den som är märkt för vandrare väger tyngst när flera ligger intill varandra. Naturvårdsverkets
        # fyller bara på där OpenStreetMap saknar en.
        lista.sort(key=lambda x: ('naturvard' in x[3], x[3].get('hiking') != 'yes', not x[2], x[0].y, x[0].x))
        rutor = collections.defaultdict(list)
        for p, m, namn, t in lista:
            cx, cy = int(m.x // ISAR[sort]), int(m.y // ISAR[sort])
            if any(m.distance(q) < ISAR[sort] for dx in (-1, 0, 1) for dy in (-1, 0, 1) for q in rutor[cx + dx, cy + dy]):
                continue
            rutor[cx, cy].append(m)
            ut.append((sort, p, (namn or '')[:80]))
    return ut


def ur_filen(fil, grova, parkeringar, finns):
    """Vägarna i en hämtad fil som är med, per klass."""
    grova, parkeringar = STRtree(grova), STRtree(parkeringar)
    inom = np.zeros((64, 200), dtype=bool)
    for r in finns:
        x, y = map(int, r.split('_'))
        inom[x, y] = True
    t = pq.read_table(fil)
    klass = np.array([BAT if typ == 'water' else KLASS[k] for typ, k in zip(t['typ'].to_pylist(), t['klass'].to_pylist())])
    infart = np.array([k in ('service', 'residential', 'living_street') for k in t['klass'].to_pylist()])
    geo = shapely.from_wkb(t['form'].to_numpy(zero_copy_only=False))
    ram = shapely.bounds(geo)
    med = inom[ram[:, 0].astype(int), (ram[:, 1] * 2).astype(int)] | inom[ram[:, 2].astype(int), (ram[:, 3] * 2).astype(int)]
    med &= ~np.isin(np.array([u or '' for u in t['under'].to_pylist()]), ['driveway', 'parking_aisle', 'alley', 'cycle_crossing'])
    for trad, avstand, vilka in ((grova, SMAVAG_M, (klass == 3) & ~infart), (parkeringar, INFART_M, infart), (grova, BAT_M, klass == BAT)):
        i = np.flatnonzero(med & vilka)
        med[i] = False
        med[i[np.unique(trad.query(meter(geo[i]), predicate='dwithin', distance=avstand)[0])]] = True
    i = np.flatnonzero(med)
    oppen = np.array([not stangd(h) for h in t['hinder'].take(i).to_pylist()], dtype=bool)
    i = i[oppen | (klass[i] == BAT)]
    print(os.path.basename(fil), len(geo), 'varav', len(i), flush=True)
    return {k: geo[i[klass[i] == k]] for k in (1, 2, 3, BAT)}


def vagarna(filer, linjer, platser, finns):
    # Lederna glesas ut först. 50 meter hit eller dit gör inget på fem kilometer.
    grova = meter(np.array([l.simplify(.0005) for l in linjer]))
    parkeringar = meter(np.array([p for sort, p, _ in platser if sort == 'parkering']))
    with ProcessPoolExecutor(3) as t:
        delar = list(t.map(ur_filen, filer, repeat(grova), repeat(parkeringar), repeat(finns)))
    ut = {}
    for k in (1, 2, 3, BAT):
        ihop = shapely.get_parts(shapely.line_merge(shapely.multilinestrings(shapely.get_parts(np.concatenate([d[k] for d in delar])))))
        # Ungefär 20 meter i nord och syd, och hälften i öst och väst. Små vägar syns bara nära och är noggrannare.
        ut[k] = shapely.simplify(ihop, .0002 if k != 3 else .00014)
    return ut


def dela(linje):
    """Delar linjen i kartans rutor, 1° x 0,5°."""
    x0, y0, x1, y1 = linje.bounds
    for x in range(math.floor(x0), math.floor(x1) + 1):
        for y in range(math.floor(y0 * 2), math.floor(y1 * 2) + 1):
            bit = linje if (math.floor(x0), math.floor(y0 * 2)) == (math.floor(x1), math.floor(y1 * 2)) else shapely.intersection(linje, shapely.box(x, y / 2, x + 1, y / 2 + .5))
            for d in shapely.get_parts(bit):
                if d.geom_type == 'LineString' and d.length > 0:
                    yield f'{x}_{y}', d


def packa(linje):
    p = np.round(np.array(linje.coords) * 1e5).astype(int)
    return np.vstack([p[:1], np.diff(p, axis=0)]).ravel().tolist()


def main():
    os.makedirs(MAPP, exist_ok=True)
    # Norden i bitar, så att minnet räcker. Finland, Danmark och Baltikum faller bort med rutorna nedan.
    ramar = [(4.5, 54.8, 31.5, 58), (4.5, 58, 11.5, 60), (11.5, 58, 20, 60), (4.5, 60, 11.5, 63), (11.5, 60, 20, 63), (4.5, 63, 24.3, 66), (4.5, 66, 31.5, 71.5)]
    vagkolumner = {'typ': falt('subtype'), 'klass': falt('class'), 'under': falt('subclass'), 'hinder': falt('access_restrictions'), 'form': falt('geometry')}
    villkor = ((falt('subtype') == 'road') & falt('class').isin(list(KLASS))) | (falt('subtype') == 'water')
    with ThreadPoolExecutor(4) as t:
        vagar = [t.submit(hamta, f'vagar-{i}', 'transportation/type=segment', villkor, r, vagkolumner) for i, r in enumerate(ramar)]
        punkter = t.submit(hamta, 'platser', 'base/type=infrastructure', falt('class').isin(list(SORT)), (4.5, 54.8, 31.5, 71.5), {'namn': falt('names', 'primary'), 'klass': falt('class'), 'taggar': falt('source_tags'), 'form': falt('geometry')})
        vagar = [v.result() for v in vagar]
        punkter = pq.read_table(punkter.result()).to_pylist()
    linjer = lederna()
    andar = andarna(linjer)
    platser = platserna(punkter + naturvards(), linjer, andar)
    finns = set(json.load(open(os.path.join(OSM, 'index.json'), encoding='utf8'))['rutor'])
    rutor = collections.defaultdict(lambda: {'vagar': collections.defaultdict(list), 'platser': []})
    for k, lista in vagarna(vagar, linjer, platser, finns).items():
        for l in lista:
            for r, d in dela(l):
                if r in finns:
                    rutor[r]['vagar'][k].append(packa(d))
    antal = collections.Counter()
    for sort, p, namn in platser:
        r = f'{math.floor(p.x)}_{math.floor(p.y * 2)}'
        if r in finns:
            antal[sort] += 1
            rutor[r]['platser'].append([sort, round(p.x * 1e5), round(p.y * 1e5)] + ([namn] if namn else []))
    if antal['parkering'] < 1000 or len(rutor) < 100:
        sys.exit(f'För lite data: {antal}, {len(rutor)} rutor. Inget skrevs.')
    shutil.rmtree(UT, ignore_errors=True)
    os.makedirs(UT)
    byte = []

    def skriv(namn, innehall):
        text = json.dumps({'kalla': '© OpenStreetMap-bidragsgivarna. Några parkeringar: Naturvårdsverket (CC0)', 'licens': 'ODbL 1.0, https://www.openstreetmap.org/copyright', 'utgava': UTGAVA, **innehall}, ensure_ascii=False, separators=(',', ':'))
        open(os.path.join(UT, f'{namn}.json'), 'w', encoding='utf8').write(text)
        byte.append((len(text), namn))

    # Alla rutor får sina filer, också de tomma, så att appen aldrig frågar efter en som saknas.
    for r in sorted(finns):
        v = rutor[r]
        sma = v['vagar'].pop(3, [])
        skriv(r, {'vagar': sorted(v['vagar'].items()), 'platser': v['platser']})
        # De små vägarna är flest och behövs först när man har zoomat in.
        skriv(f'{r}-sma', {'vagar': [[3, sma]] if sma else [], 'platser': []})
    print(dict(antal), len(rutor), 'rutor,', round(sum(b for b, _ in byte) / 1e6, 1), 'MB. Störst:', sorted(byte)[-4:])


if __name__ == '__main__':
    main()
