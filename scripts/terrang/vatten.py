"""Vattnet som terrängkartan ritas av när man har zoomat in: sjöar, älvar, hav och bäckar som linjer i stället för bildpunkter.

    pip install pyarrow shapely numpy
    python scripts/terrang/vatten.py

Skriver public/vatten: en ruta för varje ruta i public/hojd (zoom 10), ur Overture Maps (data från OpenStreetMap, ODbL).
Rutan är gzip och JSON: {"ytor": [[x, y, dx, dy ...]], "linjer": [[storlek, x, y, dx, dy ...]]} i 4096 steg per ruta. Ytorna är
ringar som fylls med varannan-regeln, så att öar blir hål. Storleken är som i 3D: 3 älvar och stora jokkar, 2 större bäckar, 1 resten.
"""
import gzip, json, math, sys
from collections import defaultdict
from pathlib import Path
import numpy as np
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import shapely

UTGAVA = '2026-12-16.0'
ROT = Path(__file__).resolve().parents[2] / 'public'
UT, Z, STEG = ROT / 'vatten', 10, 4096
# Lite utanför rutan, så att stränder och bäckar inte får en kant där två rutor möts.
KANT = 48
MINSTA_KM2 = 0.002
SORTER = ['lake', 'reservoir', 'water', 'pond', 'river', 'canal', 'ocean', 'stream']


def i_steg(p):
    """Grader till steg i hela världens ruta."""
    lat = np.radians(p[:, 1].clip(-85, 85))
    return np.column_stack([(p[:, 0] + 180) / 360, (1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / math.pi) / 2]) * 2**Z * STEG


def hamta(rutor):
    """Allt vatten som når en av rutorna, som (form, sort, namn)."""
    f = pc.field
    x, y = np.array(sorted(rutor)).T
    finns = np.zeros((2**Z + 2, 2**Z + 2), np.int32)
    finns[x + 1, y + 1] = 1
    summa = finns.cumsum(0).cumsum(1)
    lng = lambda k: k / 2**Z * 360 - 180
    lat = lambda r: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * r / 2**Z))))
    ram = (f('bbox', 'xmin') < lng(x.max() + 1)) & (f('bbox', 'xmax') > lng(x.min())) & (f('bbox', 'ymin') < lat(y.min())) & (f('bbox', 'ymax') > lat(y.max() + 1))
    d = ds.dataset(f'overturemaps-us-west-2/release/{UTGAVA}/theme=base/type=water', filesystem=fs.S3FileSystem(anonymous=True, region='us-west-2'), format='parquet')
    kol = {'form': f('geometry'), 'sort': f('class'), 'namn': f('names', 'primary'), **{k: f('bbox', k) for k in ('xmin', 'xmax', 'ymin', 'ymax')}}
    for b in d.scanner(columns=kol, filter=ram & f('subtype').isin(SORTER)).to_batches():
        if not b.num_rows:
            continue
        h = [i_steg(np.column_stack([b.column(a).to_numpy(), b.column(c).to_numpy()]).astype(float)) / STEG for a, c in (('xmin', 'ymax'), ('xmax', 'ymin'))]
        (x0, y0), (x1, y1) = (np.floor(a).astype(int).clip(0, 2**Z - 1).T for a in h)
        traff = summa[x1 + 1, y1 + 1] - summa[x0, y1 + 1] - summa[x1 + 1, y0] + summa[x0, y0] > 0
        b = b.filter(traff)
        yield from zip(shapely.from_wkb(b.column('form').to_numpy(zero_copy_only=False)), b.column('sort').to_pylist(), b.column('namn').to_pylist())


def storlekar(linjer):
    """Som vattendrag i kart3d.py: linjerna går medströms, och ett vattendrag är så stort som allt som rinner ut i det."""
    vid = defaultdict(list)
    punkter = [[tuple(p) for p in np.round(shapely.get_coordinates(g), 6)] for g, _, _ in linjer]
    for i, p in enumerate(punkter):
        for q in set(p):
            vid[q].append(i)
    till = [[j for j in vid[p[-1]] if j != i and punkter[j][-1] != p[-1]] for i, p in enumerate(punkter)]
    summa = [g.length * 111.32 * 0.6 for g, _, _ in linjer]
    fore = [0] * len(linjer)
    for l in till:
        for j in l:
            fore[j] += 1
    ko = [i for i, n in enumerate(fore) if n == 0]
    while ko:
        i = ko.pop()
        for j in till[i]:
            summa[j] += summa[i]
            fore[j] -= 1
            if fore[j] == 0:
                ko.append(j)
    return [3 if s == 'river' else 2 if km > 12 or (n and km > 4) else 1 for (_, s, n), km in zip(linjer, summa)]


def rad(p, x, y):
    p = np.round(p - [x * STEG, y * STEG]).astype(int)
    p = p[np.r_[True, (np.diff(p, axis=0) != 0).any(1)]]
    return [*p[0].tolist(), *np.diff(p, axis=0).ravel().tolist()] if len(p) > 1 else None


def main():
    rutor = {tuple(map(int, r.split('/'))) for r in json.loads((ROT / 'hojd' / 'index.json').read_text())['rutor']}
    ytor, linjer = [], []
    for g, sort, namn in hamta(rutor):
        if 'Polygon' in g.geom_type:
            if g.area * 111.32**2 * math.cos(math.radians(g.bounds[1])) >= MINSTA_KM2:
                ytor.append(g)
        elif g.geom_type == 'LineString' and sort in ('river', 'stream'):
            linjer.append((g, sort, namn))
    print(len(ytor), 'ytor och', len(linjer), 'vattendrag', flush=True)
    if not ytor:
        sys.exit('Inget vatten hittades')
    stora = storlekar(linjer)
    ytor = shapely.transform(np.array(ytor), i_steg)
    linjer = shapely.simplify(shapely.transform(np.array([l[0] for l in linjer]), i_steg), 2.5)
    ytrad, linjetrad = shapely.STRtree(ytor), shapely.STRtree(linjer)
    UT.mkdir(exist_ok=True)
    for gammal in UT.glob('*.bin'):
        gammal.unlink()
    storlek = []
    for nr, (x, y) in enumerate(sorted(rutor)):
        if nr % 200 == 0:
            print(nr, 'av', len(rutor), flush=True)
        ram = [x * STEG - KANT, y * STEG - KANT, (x + 1) * STEG + KANT, (y + 1) * STEG + KANT]
        # En älv går ofta ut över sjön den rinner till, och två ytor ovanpå varandra skulle bli ett hål.
        bitar = shapely.clip_by_rect(ytor[ytrad.query(shapely.box(*ram))], *ram)
        yta = shapely.union_all(shapely.make_valid(shapely.simplify(bitar, 1.8, preserve_topology=False)))
        ringar = [r for p in shapely.get_parts(yta) if p.geom_type == 'Polygon' for r in (p.exterior, *p.interiors)]
        a = [s for r in ringar if (s := rad(shapely.get_coordinates(r), x, y))]
        b = []
        for i in linjetrad.query(shapely.box(*ram)):
            for d in shapely.get_parts(shapely.clip_by_rect(linjer[i], *ram)):
                if d.geom_type == 'LineString' and not d.is_empty and (s := rad(shapely.get_coordinates(d), x, y)):
                    b.append([stora[i], *s])
        data = gzip.compress(json.dumps({'ytor': a, 'linjer': b}, separators=(',', ':')).encode(), 9, mtime=0)
        (UT / f'{x}_{y}.bin').write_bytes(data)
        storlek.append(len(data))
    print(len(storlek), 'rutor', f'{sum(storlek) / 1e6:.1f} MB, störst {max(storlek) / 1e3:.0f} kB')


if __name__ == '__main__':
    main()
