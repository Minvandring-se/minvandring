"""Väljer ut och namnger de lokala vandringslederna i Sverige, ur det som scripts/osm/hamta.py har hämtat.

    pip install pyarrow shapely numpy
    python scripts/osm/slingor.py <mapp>

Skriver <mapp>/slingor.json till npm run slingor. Ligger punkter.json från ledhojder i mappen skrivs också
<mapp>/langa.json, med länen och kusten för de långa lederna, till npm run hitta.

Bort tas de som redan finns i leder.json, elljusspår och motionsspår, etapper, länkar och förbindelser, leder kortare än
4 km, dubbletter och de där vägen har hål. Ett namn som bara säger en färg får reservatet eller orten efter sig, och en led
utan namn heter Vandringsled vid orten. Hela arbetsgången står i docs/kartlager.md.
"""
import glob,json,math,os,pickle,re,sys
from collections import Counter,defaultdict
import numpy as np
import pyarrow as pa,pyarrow.compute as pc,pyarrow.parquet as pq
from shapely import STRtree,make_valid,wkb
from shapely.affinity import scale
from shapely.geometry import LineString,Point
from shapely.ops import substring
from shapely.prepared import prep

LEDER=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','osm','leder.json')
os.chdir(sys.argv[1])

# ---- lederna i Sverige och vägarna de går på ----
R=pickle.load(open('rel.pkl','rb'))
want={}
for rid,(t,m) in R.items():
    for ty,ref,ro in m:
        if ty=='w': want.setdefault(ref,[]).append(rid)
wa=pa.array(list(want.keys()),pa.int64())
def bit(a,b):
    c=list(wkb.loads(a).coords);k=math.cos(math.radians(c[0][1]))
    return wkb.dumps(LineString([(x/k,y) for x,y in substring(LineString([(x*k,y) for x,y in c]),b[0],b[1],normalized=True).coords]))
W={};delade=0
for f in glob.glob('seg_*.parquet'):
    t=pq.read_table(f,columns=['src','geom','cls'])
    src=t['src'].combine_chunks()
    off=np.asarray(src.offsets); v=src.values
    first=v.field('record_id'); first=pc.if_else(pc.starts_with(first,'w'),first,'w0@1')
    ids=pc.cast(pc.replace_substring_regex(first,pattern=r'^w(\d+).*$',replacement=r'\1'),pa.int64())
    idx=np.flatnonzero(np.asarray(pc.is_in(ids,value_set=wa).to_numpy(zero_copy_only=False)))
    rad=np.searchsorted(off,idx,side='right')-1
    ii=ids.take(pa.array(idx)).to_pylist(); bt=v.field('between').take(pa.array(idx)).to_pylist()
    tt=t.take(pa.array(rad)); g=tt['geom'].to_pylist(); c=tt['cls'].to_pylist()
    for i,a,b_,x in zip(ii,g,bt,c):
        if b_ and (b_[0]>0 or b_[1]<1): a=bit(a,b_); delade+=1
        W.setdefault(i,[]).append((a,x))
se=[wkb.loads(r['g']) for r in pq.read_table('se.parquet').to_pylist() if r['s']=='country']
S=max(se,key=lambda g:g.area);P=prep(S)
out={}
for rid,(t,m) in R.items():
    ws=[r for ty,r,_ in m if ty=='w']
    hit=[w for w in ws if w in W]
    rels=[r for ty,r,_ in m if ty=='r']
    if not hit:continue
    g=wkb.loads(W[hit[0]][0][0])
    if g.geom_type!='LineString': continue
    if not P.contains(Point(g.coords[0])): continue
    out[rid]=dict(t=t,ways=ws,saknas=len(ws)-len(hit),rels=rels)
geo={w:[(list(wkb.loads(a).coords),c) for a,c in W[w]] for r in out.values() for w in r['ways'] if w in W}

# ---- urvalet ----
ram={l['namn'].lower():l['ram'] for l in json.load(open(LEDER))['leder']}
har={l['namn'].lower() for l in json.load(open(LEDER))['leder']}
NAT={'iwn','nwn','rwn'}
# Korta leder som ska med ändå, för att många åker dit för dem: id i OpenStreetMap och namnet.
KORTA={3432165:'Urskogsstigen',5471676:'Kroppekärrsrundan',6464058:'Njupeskärsslingan',7207460:'Bändan',7207461:'Kungsslingan',7466347:'Stenkällerundan',7466415:'Vitsandsrundan',9964783:'Kårsafallen',13115206:'Strandslingan, Bjurkärr',15489090:'Rihtonjira',15584223:'Skiren runt'}
def km(a,b):
    k=math.cos(math.radians((a[1]+b[1])/2));return 111.2*math.hypot((a[0]-b[0])*k,a[1]-b[1])
far=defaultdict(set)
for p,r in out.items():
    for b in r['rels']: far[b].add(p)
def forfader(i,s=None):
    s=s or set()
    for p in far.get(i,()):
        if p not in s: s.add(p);forfader(p,s)
    return s
def redan(i): t=out[i]['t'];return t.get('route')=='hiking' and t.get('network') in NAT
def ways(i,s):
    w=list(out[i]['ways']);x=out[i]['saknas']
    for b in out[i]['rels']:
        if b in out and b not in s: s.add(b);a,y=ways(b,s);w+=a;x+=y
    return w,x
gamla=set()
for i in out:
    if redan(i): gamla|=set(out[i]['ways'])
UT=re.compile(r'elljus|eljus|motion|skidsp|skidled|hundsp|park ?run|cykel|stadsvandr|city ?trail|barnvagn|tillgänglig|rullstol|hälsans? st|hälsospår|hälsoslinga|färdväg|avstick|anslutn|förbindelse|länk|alternativ|alternative|sponsorspår|löpspår|löpar|orienter|ridled|ridväg|snösko|vinterled|vinterväg|historisk promenad|poesi|konst|tipspromenad|\bpadd|kanot|\bMTB\b|sväng|old .*trail|nedlagd|stängd|spårsystem|promenad|frisbee|discgolf|connector|north sea trail|nordsjöleden|^E\d|löprunda|löpning|järnväg|tunnelbana|utegym|kyrkogård|brukskyrk',re.I)
ETAPP=re.compile(r'\b(etapp|dagsetapp|delsträcka|section|stage|etappen)\b',re.I)
KMN=re.compile(r'\b\d+([.,]\d+)?\s*(km|kilometer|m)\b',re.I)
SLUT=re.compile(r'(stig(en|ar)?|led(en|er)?|sling(a|an|or)|rund(a|an)|spår(et)?|runt|trail|varvet|route|stråk(et)?|väg(en)?)$',re.I)
ALLORD=re.compile(r'^(?:(mörk|ljus)?(röd|rött|röda|gul|gult|gula|blå|blått|blåa|grön|grönt|gröna|vit|vitt|vita|orange|orangea|lila|svart|svarta|brun|bruna|rosa)|sling(a|an|or)|led|leden|stig(en)?|spår(et)?|rund(a|an)|runt|kort(a)?|lång(a)?|korta|stora|lilla|mellan|norra|södra|östra|västra|vandringsled(en)?|vandringsstig(en)?|naturstig(en)?|natur|och|&|kulturstig(en)?|kultur|naturled(en)?|strövstig|skogs(stigen|slingan|rundan|spåret)|sjö(stigen|slingan|rundan|leden)|strand(stigen|slingan|rundan|leden)|vandrings(slinga|slingan|runda|rundan|stig|väg)|blue|red|yellow|green|white|trail|loop|nature|markerad|the|[a-d]|\d+)$',re.I)
class ALLM:
    match=staticmethod(lambda n: all(ALLORD.match(x) for x in re.split(r'[\s,/()+-]+',n) if x))
# platser
se=pq.read_table('se.parquet').to_pylist()
lan=[(r['n'],wkb.loads(r['g'])) for r in se if r['s']=='region' and r['c']=='land'];lt=STRtree([g for _,g in lan])
res=[(r['n'],wkb.loads(r['g'])) for r in pq.read_table('res.parquet').to_pylist() if r['c'] in('nature_reserve','national_park','strict_nature_reserve','protected_landscape_seascape') and not re.search(r'fågelskydd|djurskydd|sälskydd|naturvårdsomr|vattenskydd|biotop|SE0|fiske',r['n'] or '',re.I)];res=[(n,g) for n,g in res if g.geom_type in('Polygon','MultiPolygon')];rt=STRtree([g for _,g in res])
ort=[(r['n'],r['c'],wkb.loads(r['g'])) for r in pq.read_table('ort.parquet').to_pylist() if r['s']=='locality'];ot=STRtree([g for *_,g in ort])
_l=make_valid([wkb.loads(r['g']) for r in se if r['s']=='country' and r['c']=='land'][0]);_m=make_valid([wkb.loads(r['g']) for r in se if r['s']=='country' and r['c']=='maritime'][0])
HAV=_m.difference(_l).simplify(.0005);
hdel=[g for g in getattr(HAV,'geoms',[HAV])];ht=STRtree(hdel)
def havsnara(p,d=.02):
    b=Point(p).buffer(d,quad_segs=4);b=scale(b,xfact=1/math.cos(math.radians(p[1])))
    return ht.query(b,predicate='intersects').size>0
def narort(p,far=.15):
    best=None
    for i in ot.query(Point(p).buffer(far)):
        n,c,g=ort[i];d=km(p,(g.x,g.y))-{'hamlet':0,'village':3,'town':5,'city':6}.get(c,0)
        if best is None or d<best[0]: best=(d,n)
    return best and best[1]
def vid(pts):
    s=pts[::max(1,len(pts)//25)];c=Counter()
    for p in s:
        for i in set(rt.query(Point(p),predicate='within').tolist()): c[i]+=1
    b=[(k,i) for i,k in c.items() if k>=.5*len(s)]
    if b: 
        i=max(b,key=lambda x:(x[0],-res[x[1]][1].area))[1]; n=res[i][0]
        k=re.sub(r"\s*(natur|kultur)reservat(et)?$| nature reserve$|^naturreservatet ",'',n,flags=re.I)
        if k!=n and re.search(r'(?<!for)(?<!hor)[bcdfghjklmnprtvz]s$',k) : k=k[:-1]
        elif k!=n and re.search(r'(arnas|ornas|ernas)$',k): k=k[:-1]
        if len(k)>2: return k,n
    m=pts[len(pts)//2]
    return narort(m)
def snappa(L,tol=4):
    # Ändarna som nästan möts blir samma punkt: bitarna är klippta på mätta avstånd och hamnar någon meter fel.
    andar=[];ut=[]
    def n(p):
        for q in andar:
            if km(p,q)*1000<tol: return q
        andar.append(p);return p
    for c in L:
        c=[tuple(c[0]),*map(tuple,c[1:-1]),tuple(c[-1])];c[0]=n(c[0]);c[-1]=n(c[-1]);ut.append(c)
    # En lös ände går ihop med den närmaste punkten på en annan bit.
    grad=Counter(p for c in ut for p in (c[0],c[-1]));inne={p for c in ut for p in c[1:-1]}
    for i,c in enumerate(list(ut)):
        for p in (c[0],c[-1]):
            if grad[p]!=1 or p in inne: continue
            q=min((q for j,d in enumerate(ut[:]) if j!=i and len(d)>1 and p not in (d[0],d[-1]) for q in d if abs(q[1]-p[1])<.001),key=lambda q:km(p,q),default=None)
            if q and 0<km(p,q)<.07: ut.append([p,q]);grad[p]+=1;grad[q]+=1
    return ut
def snygg(n):
    n=re.sub(r'\s+',' ',n).strip().strip('.,').replace(' sitg',' stig').replace('Olsarunden','Olsarundan')
    m=re.match(r'^(.{4,40}?)\s*(?:[-–:,])\s+(.+)$',n)
    if m and SLUT.search(m[2]) and not SLUT.search(m[1]) and not ETAPP.search(n): n=f'{m[2][0].upper()+m[2][1:]}, {m[1]}'
    return n[:1].upper()+n[1:]
C=[];bort=Counter()
for i,r in out.items():
    t=r['t'];n=(t.get('name') or t.get('name:sv') or '').strip()
    f=forfader(i);rundnamn=re.search(r'runt\b|rund(a|an)\b|sling(a|an)\b',n,re.I) and n.lower() not in har
    if redan(i) and not(f and rundnamn): continue
    if any(redan(p) for p in f) and not rundnamn: bort['del av led']+=1;continue
    if t.get('route') not in('hiking','foot'): bort['typ']+=1;continue
    if t.get('state') in('proposed','disabled') : bort['plan']+=1;continue
    if UT.search(n) or ETAPP.search(n) or KMN.search(n): bort['namn']+=1;continue
    samma=n.lower() in har
    w,x=ways(i,{i});w=list(dict.fromkeys(w))
    L=[c for a in w for c,_ in geo.get(a,[])]
    if 3<sum(km(a,b) for c in L for a,b in zip(c,c[1:])): L=snappa(L)
    l=sum(km(a,b) for c in L for a,b in zip(c,c[1:]))
    if x>.05*len(w)+1: bort['hål']+=1;continue
    if samma:
        b=ram[n.lower()];p=L[0][0] if L else (0,0)
        if b[0]-.2<p[0]<b[2]+.2 and b[1]-.1<p[1]<b[3]+.1: bort['finns redan']+=1;continue
    if l<3.9 and i not in KORTA: bort['kort']+=1;continue
    vg=sum(km(a,b) for a_ in w for c,k in geo.get(a_,[]) if k in('primary','secondary','tertiary','trunk','motorway') for a,b in zip(c,c[1:]))
    if re.search(r' [–-] ',snygg(n)) : bort['sträcka']+=1;continue
    if sum(a in gamla for a in w)>.9*len(w) and len(w)>2 and not re.search(r'runt|rund|sling',n,re.I): bort['på annan led']+=1;continue
    C.append(dict(id=i,namn=n,w=set(w),L=L,km=l,barn=[b for b in r['rels'] if b in out],far=f,t=t))
# dubbletter
C.sort(key=lambda c:(not c['namn'],c['id']));keep=[];idx=defaultdict(list)
for c in C:
    dub=False
    for j in {j for a in c['w'] for j in idx[a]}:
        k=keep[j];s=len(k['w']&c['w'])
        if s>.9*len(k['w']|c['w']): dub=True
    if dub: bort['dubblett']+=1;continue
    for a in c['w']: idx[a].append(len(keep))
    keep.append(c)
ut=[]
for c in keep:
    pts=[p for l in c['L'] for p in l]
    mitt=pts[len(pts)//2];v=vid(pts);n=snygg(c['namn']) if c['namn'] else ''
    la=next((lan[i][0] for p in (mitt,pts[0],pts[-1]) for i in lt.query(Point(p),predicate='within')),None)
    sp=pts[::max(1,len(pts)//12)];kust=sum(havsnara(p) for p in sp)>=.5*len(sp)
    vt=v
    if isinstance(v,tuple): v,vt=v
    if not v and (not n or ALLM.match(n)): bort['utan plats']+=1;continue
    allm=bool(n and ALLM.match(n))
    ut.append(dict(id=c['id'],namn=n,allm=allm,vid=v,lan=la,kust=kust,vidtext=vt,km=round(c['km'],1),L=c['L'],far=sorted(c['far']),barn=c['barn'],orter=sorted({(round(km(p,(ort[i][2].x,ort[i][2].y)),2),ort[i][0],ort[i][2].x,ort[i][2].y) for p in pts[::max(1,len(pts)//60)] for i in ot.query(Point(p).buffer(.03))})[:6]))

# ---- namnen och formen ----
def forenkla(p,tol=.00006):
    return [[round(x,5),round(y,5)] for x,y in LineString(p).simplify(tol,preserve_topology=False).coords]
FARG=re.compile(r'^((mörk|ljus)?(röd|rött|gul|gult|blå|blått|grön|grönt|vit|vitt|orange|lila|svart|brun|rosa)|[/&]|och)$',re.I)
for u in ut:
    n=u['namn']
    if not n: n='Vandringsled vid '+u['vid'];u['utannamn']=True
    elif u['allm']:
        if all(FARG.match(x) for x in re.split(r'[\s]+',n)): n+=' led'
        n=n if u['vid'].lower() in n.lower() else f"{n}, {u['vid']}"
    u['n']=n
c=Counter(u['n'].lower() for u in ut)
for u in ut:
    if (c[u['n'].lower()]>1 or u['n'].lower() in har) and u['vid'].lower() not in u['n'].lower(): u['n']+=', '+u['vid']
c=Counter()
for u in sorted(ut,key=lambda u:-u['km']):
    c[u['n'].lower()]+=1;k=c[u['n'].lower()]
    if k>1: u['n']+=f' {k}'
    assert u['n'].lower() not in har,u['n']
json.dump([dict(**({'kort':True} if u['id'] in KORTA else {}),id=u['id'],namn=u['n'],vid=u['n'].rsplit(', ',1)[1] if ', ' in u['namn'] and not u['allm'] else u['vidtext'],plats=u['vid'],lan=u['lan'],kust=u['kust'],far=u['far'],barn=u['barn'],orter=[[o[1],round(o[2],5),round(o[3],5)] for o in u['orter']],linjer=[forenkla(l) for l in u['L']]) for u in ut],open('slingor.json','w'),ensure_ascii=False)
print(len(ut),'leder valda. Bortvalda:',dict(bort))


# ---- länen och kusten för de långa lederna, till npm run hitta ----
if os.path.exists('punkter.json'):
    land={l['namn']:l['land'] for l in json.load(open(LEDER))['leder']}
    ut={}
    for l in json.load(open('alla/punkter.json'))['leder']:
        if 'SE' not in land.get(l['led'],[]): continue
        p=l['punkter'];s=p[::max(1,len(p)//60)]
        c=Counter(lan[i][0] for q in s for i in lt.query(Point(q),predicate='within'))
        ut[l['led']]=dict(lan=[n for n,k in c.most_common() if k>=.05*len(s)],kust=sum(havsnara(q) for q in s)>=.5*len(s))
    json.dump(ut,open('langa.json','w'),ensure_ascii=False)
