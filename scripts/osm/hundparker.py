"""Gränserna för nationalparkerna i fjällen där hund bara får följa med på vintern, till public/osm/hundparker.json.

    pip install pyarrow shapely
    python scripts/osm/hundparker.py [overture]

Gränserna kommer från Overture Maps (OpenStreetMap, ODbL) och är förenklade till ungefär 200 meter. Reglerna och källan
står i src/moduler/turer/logik/hundregler.ts.
"""
import json,sys
import pyarrow.dataset as ds, pyarrow.fs as fs, shapely
from pyarrow.dataset import field as f

UTGAVA=sys.argv[1] if len(sys.argv)>1 else '2026-12-16.0'
NAMN={'Padjelanta':'Padjelanta','Sarek':'Sarek','Stora Sjöfallet':'Stora Sjöfallet','Muddus':'Muddus','Pieljekaise':'Pieljekaise','Vadvetjåkka nationalpark':'Vadvetjåkka'}
d=ds.dataset(f'overturemaps-us-west-2/release/{UTGAVA}/theme=base/type=land_use',filesystem=fs.S3FileSystem(anonymous=True,region='us-west-2'),format='parquet')
rader=d.to_table(columns=['names','geometry'],filter=(f('class')=='national_park')&(f('bbox','xmin')>14)&(f('bbox','xmax')<22.5)&(f('bbox','ymin')>65.5)&(f('bbox','ymax')<69)).to_pylist()
parker={}
for r in rader:
    namn=NAMN.get((r['names'] or {}).get('primary'))
    if not namn: continue
    g=shapely.from_wkb(r['geometry']).simplify(0.002)
    for p in getattr(g,'geoms',[g]):
        parker.setdefault(namn,[]).extend([[round(x,4),round(y,4)] for x,y in ring.coords] for ring in [p.exterior,*p.interiors])
saknas=set(NAMN.values())-set(parker)
if saknas: sys.exit(f'Saknas: {", ".join(sorted(saknas))}')
with open('public/osm/hundparker.json','w') as ut:
    json.dump({'kalla':'© OpenStreetMap','licens':'ODbL 1.0','parker':[{'namn':n,'ringar':parker[n]} for n in sorted(parker)]},ut,ensure_ascii=False,separators=(',',':'))
