"""
Platser längs lederna ur Geofabriks OpenStreetMap-filer: vatten, eldplatser, rastplatser, toppar, utsikter,
vadställen, tältplatser och toaletter. Körs efter osm_leder.py, se docs/kartlager.md.

    python scripts/osm/osm_platser.py sweden-latest.osm.pbf norway-latest.osm.pbf

Skriver till mappen resultat/ där filerna ligger:
    platser.json            siffrorna per typ och land, och storlekarna
    platser.geojson         alla platser som punkter

Datan är © OpenStreetMap-bidragsgivarna, ODbL (https://www.openstreetmap.org/copyright).
Allt skrivs först till tillfälliga filer, och inget skrivs om ingen plats hittas.
"""

import gzip
import json
import os
import sys
import time

import osmium
import osmium.filter

# (typ i appen, nyckel, värde). Ordningen avgör vilken typ en plats får om den har flera taggar.
TYPER = [
    ("vatten", "amenity", "drinking_water"),
    ("vatten", "natural", "spring"),
    ("eldplats", "leisure", "firepit"),
    ("eldplats", "amenity", "bbq"),
    ("rastplats", "tourism", "picnic_site"),
    ("topp", "natural", "peak"),
    ("utsikt", "tourism", "viewpoint"),
    ("vadstalle", "ford", "yes"),
    ("talplats", "tourism", "camp_site"),
    ("toalett", "amenity", "toilets"),
]
TAGGAR = sorted({(k, v) for _, k, v in TYPER})
DECIMALER = 5
# Sätts i main till mappen resultat/ där osm-filerna ligger, så att den aldrig hamnar i repot.
MAPP = "resultat"


def logg(text):
    print(f"{time.strftime('%H:%M:%S')} {text}", flush=True)


def land_for(fil):
    namn = os.path.basename(fil).lower()
    for land, kod in (("sweden", "SE"), ("norway", "NO"), ("finland", "FI"), ("denmark", "DK")):
        if land in namn:
            return kod
    return namn


def taggar(obj):
    return {t.k: t.v for t in obj.tags}


def typ_for(t):
    for typ, k, v in TYPER:
        if t.get(k) == v:
            return typ
    return None


def egenskaper(t, typ):
    e = {"typ": typ, "namn": t.get("name")}
    if typ == "topp" and t.get("ele"):
        e["hojd"] = t.get("ele")
    if typ == "vatten":
        e["drickbart"] = t.get("drinking_water") or ("yes" if t.get("amenity") == "drinking_water" else None)
    if typ == "talplats":
        e["avgift"] = t.get("fee")
    if t.get("seasonal"):
        e["sasong"] = t.get("seasonal")
    return {k: v for k, v in e.items() if v is not None}


def skriv_sakert(sokvag, data):
    tmp = sokvag + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data)
    os.replace(tmp, sokvag)


def main(filer):
    if not filer:
        sys.exit("Ange filerna, till exempel: python osm_platser.py sweden-latest.osm.pbf norway-latest.osm.pbf")
    for f in filer:
        if not os.path.isfile(f):
            sys.exit(f"Filen finns inte: {f}")
    global MAPP
    MAPP = os.path.join(os.path.dirname(os.path.abspath(filer[0])), "resultat")
    os.makedirs(MAPP, exist_ok=True)
    start = time.time()
    platser = {}

    for fil in filer:
        land = land_for(fil)
        logg(f"{land}: läser platser som punkter")
        for n in osmium.FileProcessor(fil, osmium.osm.NODE).with_filter(osmium.filter.TagFilter(*TAGGAR)):
            t = taggar(n)
            typ = typ_for(t)
            if typ and n.location.valid():
                platser.setdefault(f"n{n.id}", [t, typ, (n.location.lon, n.location.lat), set()])[3].add(land)
        logg(f"{land}: läser platser som ytor och linjer")
        vagar = {}
        for w in osmium.FileProcessor(fil, osmium.osm.WAY).with_filter(osmium.filter.TagFilter(*TAGGAR)):
            t = taggar(w)
            typ = typ_for(t)
            if typ:
                vagar[w.id] = (t, typ, [x.ref for x in w.nodes])
        noder = set()
        for _, _, refs in vagar.values():
            noder.update(refs)
        logg(f"{land}: läser {len(noder)} noder för {len(vagar)} ytor och linjer")
        pos = {}
        if noder:
            for n in osmium.FileProcessor(fil, osmium.osm.NODE).with_filter(osmium.filter.IdFilter(noder)):
                if n.location.valid():
                    pos[n.id] = (n.location.lon, n.location.lat)
        for wid, (t, typ, refs) in vagar.items():
            p = [pos[r] for r in refs if r in pos]
            if p:
                mitt = (sum(x[0] for x in p) / len(p), sum(x[1] for x in p) / len(p))
                platser.setdefault(f"w{wid}", [t, typ, mitt, set()])[3].add(land)

    if not platser:
        sys.exit("Inga platser hittades. Inget skrevs.")

    features = [
        {
            "type": "Feature",
            "properties": {"id": k, **egenskaper(t, typ), "land": sorted(l)},
            "geometry": {"type": "Point", "coordinates": [round(p[0], DECIMALER), round(p[1], DECIMALER)]},
        }
        for k, (t, typ, p, l) in platser.items()
    ]
    attribution = "© OpenStreetMap-bidragsgivarna, ODbL, https://www.openstreetmap.org/copyright"
    alla = json.dumps({"type": "FeatureCollection", "attribution": attribution, "features": features}, ensure_ascii=False, separators=(",", ":")).encode()

    per = {}
    for f in features:
        e = f["properties"]
        for land in e["land"]:
            r = per.setdefault(e["typ"], {}).setdefault(land, {"antal": 0, "med_namn": 0})
            r["antal"] += 1
            if e.get("namn"):
                r["med_namn"] += 1
    storlek = {}
    for typ in per:
        b = json.dumps([f for f in features if f["properties"]["typ"] == typ], ensure_ascii=False, separators=(",", ":")).encode()
        storlek[typ] = {"byte": len(b), "gzip": len(gzip.compress(b))}
    resultat = {
        "skapad": time.strftime("%Y-%m-%d %H:%M"),
        "filer": [{"fil": os.path.basename(f), "byte": os.path.getsize(f)} for f in filer],
        "sekunder": round(time.time() - start),
        "totalt": len(features),
        "per_typ_och_land": per,
        "storlek_per_typ": storlek,
        "storlek_alla": {"byte": len(alla), "gzip": len(gzip.compress(alla))},
    }
    skriv_sakert(os.path.join(MAPP, "platser.geojson"), alla)
    skriv_sakert(os.path.join(MAPP, "platser.json"), json.dumps(resultat, ensure_ascii=False, indent=2).encode())
    logg(f"Klart på {resultat['sekunder']} s. {len(features)} platser. Se resultat/platser.json")


if __name__ == "__main__":
    main(sys.argv[1:])
