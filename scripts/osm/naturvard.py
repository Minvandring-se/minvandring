"""Lägger till leder ur Naturvårdsverkets öppna data (CC0) i <mapp>/slingor.json, för de leder som saknas i OpenStreetMap.

    pip install pyproj
    python scripts/osm/naturvard.py <mapp> <Leder.geojson>

Leder.geojson är lagret Leder från geodata.naturvardsverket.se. Kör efter slingor.py och före npm run slingor. Går att köra om.
Bara leder där namnet och längden stämmer med den som sköter leden är med. Hela arbetsgången står i docs/kartlager.md.
"""
import json,math,sys
from pyproj import Transformer

MAPP,LEDER=sys.argv[1:3]
T=Transformer.from_crs(3006,4326,always_xy=True).transform
F=json.load(open(LEDER))['features']
def km(a,b): return 111.2*math.hypot((a[0]-b[0])*math.cos(math.radians((a[1]+b[1])/2)),a[1]-b[1])
def langd(l): return sum(map(km,l,l[1:]))
def bitar(falt,varde):
    """Alla bitar med namnet, utan dubbletter (samma ändar och nästan samma längd) och utan tomma bitar. Vinterlederna på snö är inte med."""
    ut=[]
    for f in F:
        if (f['properties'][falt] or '').strip()!=varde or f['properties']['LEDKATEGORI']!='Barmarksled': continue
        g=f['geometry']
        for c in [g['coordinates']] if g['type']=='LineString' else g['coordinates']:
            l=[[round(x,5) for x in T(*p[:2])] for p in c]
            if langd(l)<0.02: continue
            if any(abs(langd(l)-langd(m))<0.05 and min(max(km(l[0],m[0]),km(l[-1],m[-1])),max(km(l[0],m[-1]),km(l[-1],m[0])))<0.05 for m in ut): continue
            ut.append(l)
    if not ut: sys.exit(f'Hittar inte {varde}')
    return ut
def ihop(ls):
    """Bitarna i följd. Mellan två bitar får det vara högst 50 meter."""
    a=ls[0]
    kvar=ls[1:]
    while kvar:
        d,i,m=min((km(a[-1] if s>1 else a[0],l[0] if s%2 else l[-1]),i,s) for i,l in enumerate(kvar) for s in range(4))
        if d>0.05: sys.exit(f'Hål på {d*1000:.0f} meter')
        l=kvar.pop(i)
        l=l if m%2 else l[::-1]
        a=a+l if m>1 else l[::-1]+a
    return a
def klipp(l,p):
    """Delen av linjen från slutet fram till punkten."""
    i=min(range(len(l)),key=lambda i:km(l[i],p))
    if km(l[i],p)>0.05: sys.exit(f'Punkten ligger {km(l[i],p)*1000:.0f} meter från leden')
    return l[i:]

def led(namn,vag=None): return ihop(bitar('LEDNAMN',vag or namn))
def etapp(text): return max(bitar('STATLIGLED',text),key=langd)

def fyrkanten():
    """Vålådalen, Lunndörrsstugorna, Vålåstugorna, Stensdalsstugorna och Vålådalen."""
    stensdalen=etapp('Stensdalen - Skaftet (led 59) (Z 57)')
    z59=etapp('Vålådalen - Vålåstugorna (justerad) (Z 59)')
    vala=klipp(z59,stensdalen[-1])
    vast=etapp('Vålådalen - Stensdalsstugorna (Z 49)')
    sista=klipp(z59[::-1],vast[0])
    soder=etapp('Vålåstugorna - Lunndörrstugorna (Z 61)')[::-1]
    ut=etapp('Lunndörrsstugorna - Lunndörrspasset - Tossåsen (Z 77)')[::-1]
    return ihop_i_foljd([etapp('Vålådalen - Lunndörrstugorna (Z 62)'),klipp(ut[::-1],soder[0])[::-1],soder,vala[::-1],stensdalen[::-1],vast[::-1],sista])
def ihop_i_foljd(ls):
    for a,b in zip(ls,ls[1:]):
        if km(a[-1],b[0])>0.15: sys.exit(f'Hål på {km(a[-1],b[0])*1000:.0f} meter')
    return [p for l in ls for p in l]

# namn, vid, län, linjer, längden enligt den som sköter leden, kort
NYA=[
    ('Hovfjällsrundan','Hovfjället','Värmlands län',[led('Led Hovfjällsrundan')],12,False),
    ('Björnåsrundan','Hovfjället','Värmlands län',[led('Led Björnåsrundan Hovfjället')],8,False),
    ('Tjärnrundan','Ängsö nationalpark','Västmanlands län',[led('Tjärnrundan')],4,True),
    ('Wibecksleden','Store Mosse nationalpark','Jönköpings län',[led('Wibecksleden')],0.8,True),
    ('Vålådalsfyrkanten','Vålådalen','Jämtlands län',[fyrkanten()],55,False),
    ('Klintkustleden genom Hall-Hangvar','Hall-Hangvar','Gotlands län',[led('Klintkustleden')],11,False),
    ('Klintkustleden vid Björkume','Björkume','Gotlands län',[led('Klintkustleden - Björkume')],4,True),
]
S=[s for s in json.load(open(f'{MAPP}/slingor.json')) if not s.get('nv')]
har={s['namn'] for s in S}
for i,(namn,vid,lan,linjer,ska,kort) in enumerate(NYA):
    l=sum(map(langd,linjer));print(f'{namn}: {l:.2f} km, ska vara ungefär {ska}, ändarna {km(linjer[0][0],linjer[-1][-1]):.2f} km isär')
    if abs(l-ska)>max(1.5,ska*0.1): sys.exit('Längden stämmer inte')
    if namn in har: sys.exit('Finns redan')
    S.append({**({'kort':True} if kort else {}),'nv':True,'id':-1-i,'namn':namn,'vid':vid,'plats':vid,'lan':lan,'kust':'Klintkust' in namn,'far':[],'barn':[],'orter':[],'linjer':linjer})
json.dump(S,open(f'{MAPP}/slingor.json','w'),ensure_ascii=False)
