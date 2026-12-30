"""Namnen på sjöar, toppar och orter runt lederna, ur Overture Maps (data från OpenStreetMap, ODbL).

    pip install pyarrow shapely
    python scripts/osm/namn.py <mapp> [2026-12-16.0]
    npm run kartnamn -- <mapp>

Hämtar bara raderna i Sverige och Norge och skriver <mapp>/namn.json. Sedan gör npm run kartnamn filerna i
public/osm/namn. Arbetsgången står i docs/kartlager.md.
"""
import json, math, os, sys
from concurrent.futures import ThreadPoolExecutor
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
from shapely import wkb

MAPP = sys.argv[1]
UTGAVA = sys.argv[2] if len(sys.argv) > 2 else '2026-12-16.0'
MINSTA_SJO_KM = .3  # roten ur ytan

s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')
falt = pc.field


def hamta(tema, villkor, **kolumner):
    d = ds.dataset(f'overturemaps-us-west-2/release/{UTGAVA}/theme={tema}', filesystem=s3, format='parquet')
    ruta = (falt('bbox', 'xmin') > 4.5) & (falt('bbox', 'xmin') < 31.5) & (falt('bbox', 'ymin') > 54.8) & (falt('bbox', 'ymin') < 71.5)
    t = d.to_table(columns={'namn': falt('names', 'primary'), 'form': falt('geometry'), **kolumner}, filter=ruta & pc.is_valid(falt('names')) & villkor)
    return t.to_pylist()


def yta_km2(g):
    return g.area * 111.3 ** 2 * math.cos(math.radians(g.centroid.y))


def toppar():
    rader = hamta('base/type=land', falt('class').isin(['peak', 'hill']), hojd=falt('elevation'))
    return [[r['namn'], round(p.x, 5), round(p.y, 5), r['hojd']] for r in rader for p in [wkb.loads(r['form'])] if p.geom_type == 'Point']


def vatten():
    ut = []
    for r in hamta('base/type=water', falt('subtype').isin(['lake', 'reservoir', 'water'])):
        g = wkb.loads(r['form'])
        if 'Polygon' not in g.geom_type:
            continue
        km = math.sqrt(yta_km2(g))
        if km < MINSTA_SJO_KM:
            continue
        p = g.representative_point()
        ut.append([r['namn'], round(p.x, 5), round(p.y, 5), round(km, 1)])
    return ut


def orter():
    rader = hamta('divisions/type=division', falt('country').isin(['SE', 'NO']) & falt('subtype').isin(['locality', 'neighborhood', 'microhood']), sort=falt('class'))
    return [[r['namn'], round(p.x, 5), round(p.y, 5), r['sort']] for r in rader for p in [wkb.loads(r['form']).centroid]]


with ThreadPoolExecutor(3) as t:
    delar = {k: t.submit(f) for k, f in (('toppar', toppar), ('vatten', vatten), ('orter', orter))}
os.makedirs(MAPP, exist_ok=True)
json.dump({'utgava': UTGAVA, **{k: d.result() for k, d in delar.items()}}, open(os.path.join(MAPP, 'namn.json'), 'w', encoding='utf8'), ensure_ascii=False)
print({k: len(d.result()) for k, d in delar.items()})
