"""Hämtar det som scripts/osm/slingor.py räknar på: alla märkta vandringsleder, vägarna de går på, reservaten och orterna.

    pip install pyarrow shapely osmium
    python scripts/osm/hamta.py <mapp> [planetfil] [overture]

planetfil är till exempel 2026/planet-261228.osm.pbf och overture 2026-12-16.0. Byt till de senaste när det görs om.
Ur planetfilen hämtas bara slutet, där relationerna ligger (ungefär 1 GB av 97). Vägarnas form kommer från Overture Maps,
som bygger på samma OpenStreetMap-data och går att hämta för bara Sverige. Båda ligger öppet på AWS och har licensen
ODbL. Hela arbetsgången står i docs/kartlager.md.
"""
import os,pickle,struct,sys,urllib.request,zlib
from concurrent.futures import ThreadPoolExecutor
import osmium,osmium.filter
import pyarrow.compute as pc,pyarrow.dataset as ds,pyarrow.fs as fs,pyarrow.parquet as pq

MAPP=sys.argv[1]
PLANET=sys.argv[2] if len(sys.argv)>2 else '2026/planet-261228.osm.pbf'
OVERTURE=sys.argv[3] if len(sys.argv)>3 else '2026-12-16.0'
U='https://osm-planet-eu-central-1.s3.dualstack.eu-central-1.amazonaws.com/planet/pbf/'+PLANET
os.makedirs(MAPP,exist_ok=True);os.chdir(MAPP)
N=int(urllib.request.urlopen(urllib.request.Request(U,method='HEAD'),timeout=60).headers['Content-Length'])


def rng(a,b):
    for i in range(5):
        try: return urllib.request.urlopen(urllib.request.Request(U,headers={'Range':f'bytes={a}-{b-1}'}),timeout=60).read()
        except Exception as e: err=e
    raise err
def varint(d,i):
    r=s=0
    while True:
        c=d[i];i+=1;r|=(c&127)<<s;s+=7
        if c<128:return r,i
def fields(d):
    i=0
    while i<len(d):
        k,i=varint(d,i)
        if k&7==0:v,i=varint(d,i)
        elif k&7==2:
            l,i=varint(d,i);v=d[i:i+l];i+=l
        else: raise ValueError(k)
        yield k>>3,v
def sync(off,win=1<<20):
    while True:
        try: return sync1(off,win)
        except LookupError: win*=4
def sync1(off,win):
    d=rng(off,min(N,off+win)); p=0
    while True:
        p=d.find(b'\x0a\x07OSMData',p)
        if p<4:
            if p<0: raise LookupError
            p+=1;continue
        hl=struct.unpack('>I',d[p-4:p])[0]
        if hl<64:break
        p+=1
    f=dict(fields(d[p:p+hl])); a=p+hl;n=f[3]
    blob=d[a:a+n] if a+n<=len(d) else rng(off+a,off+a+n)
    b=dict(fields(blob)); raw=b.get(1) or zlib.decompress(b[3])
    kinds=set()
    for k,v in fields(raw):
        if k==2:
            kinds|={x for x,_ in fields(v)}
    return off+p-4, kinds


def relationer():
    """Planetfilen ligger i ordningen punkter, vägar, relationer. Halveringen hittar var relationerna börjar."""
    lo,hi=int(N*.5),N-(1<<22)
    while hi-lo>1<<23:
        m=(lo+hi)//2
        if 4 in sync(m)[1]: hi=m
        else: lo=m
    start=sync(lo)[0]
    hl=struct.unpack('>I',rng(0,4))[0];f=dict(fields(rng(4,4+hl)))
    steg=1<<25
    with ThreadPoolExecutor(8) as p,open('rel.osm.pbf','wb') as ut:
        ut.write(rng(0,4+hl+f[3]))
        for bit in p.map(lambda a:rng(a,min(N,a+steg)),range(start,N,steg)): ut.write(bit)
    R={}
    for r in osmium.FileProcessor('rel.osm.pbf',osmium.osm.RELATION).with_filter(osmium.filter.TagFilter(('route','hiking'),('route','foot'),('type','superroute'))):
        R[r.id]=({x.k:x.v for x in r.tags},[(m.type,m.ref,m.role) for m in r.members])
    pickle.dump(R,open('rel.pkl','wb'));print(len(R),'leder i världen')


f=pc.field
S3=fs.S3FileSystem(anonymous=True,region='us-west-2')
def overture(tema,villkor,kolumner,fil):
    d=ds.dataset(f'overturemaps-us-west-2/release/{OVERTURE}/theme={tema}',filesystem=S3,format='parquet')
    t=d.to_table(filter=villkor,columns=kolumner);pq.write_table(t,fil);print(fil,t.num_rows)


if __name__=='__main__':
    relationer()
    namn={'n':f('names','primary'),'s':f('subtype'),'c':f('class'),'g':f('geometry')}
    bredd=(f('bbox','xmin')>10.5)&(f('bbox','xmin')<24.3)
    overture('divisions/type=division_area',(f('country')=='SE')&f('subtype').isin(['country','region']),namn,'se.parquet')
    overture('divisions/type=division',bredd&(f('country')=='SE')&pc.is_valid(f('names')),namn,'ort.parquet')
    overture('base/type=land_use',bredd&(f('bbox','ymin')>55)&(f('bbox','ymin')<69.2)&pc.is_valid(f('names'))&(f('subtype')=='protected'),namn,'res.parquet')
    for y0,y1 in((55,58),(58,60),(60,63),(63,69.2)):
        overture('transportation/type=segment',bredd&(f('bbox','ymin')>=y0)&(f('bbox','ymin')<y1)&(f('subtype')=='road'),{'src':f('sources'),'geom':f('geometry'),'cls':f('class')},f'seg_{y0}.parquet')
