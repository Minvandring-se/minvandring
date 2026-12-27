"""
Leder och stugor ur Geofabriks OpenStreetMap-filer, första steget till kartlagren. Så görs det: docs/kartlager.md.

    python scripts/osm/osm_leder.py sweden-latest.osm.pbf norway-latest.osm.pbf

Skriver till mappen resultat/ där filerna ligger:
    resultat.json   siffrorna: de nio lederna, antal per typ och land, storlekar
    leder.geojson   lederna (route=hiking med network iwn, nwn eller rwn), förenklade
    stugor.geojson  stugor och skydd som punkter

Datan är © OpenStreetMap-bidragsgivarna, ODbL (https://www.openstreetmap.org/copyright).

Säkerhet för datan:
- Allt skrivs först till tillfälliga filer, kontrolleras och byter sedan ut de gamla. Ett fel skriver aldrig över
  ett tidigare resultat.
- Skriptet avbryter om inga leder hittas, eller om någon av de nio lederna som fanns förra gången saknas nu.
"""

import gzip
import json
import math
import os
import re
import sys
import time

import osmium
import osmium.filter

NETWORK = {"iwn", "nwn", "rwn"}
# Ledens namn och hur den heter i OpenStreetMap.
NIO = {
    "Kungsleden": ["Kungsleden"],
    "Padjelantaleden": ["Padjelantaleden"],
    "Nordkalottleden": ["Nordkalottleden", "Nordkalottruta"],
    "Jämtlandstriangeln": ["Jämtlandstriangeln"],
    "Höga Kustenleden": ["Höga Kustenleden", "Höga Kusten-leden"],
    "Sörmlandsleden": ["Sörmlandsleden"],
    "Upplandsleden": ["Upplandsleden"],
    "Bohusleden": ["Bohusleden"],
    "Skåneleden": ["Skåneleden"],
}
# Europalederna och Nordsjöleden, som har andra leder som sina delar. Samma mönster som EUROPALED i kartlagerimport.ts.
EUROPALED = re.compile(
    r"^(europ(ean|aled|aväg)|euroopan)\b|^E\d+\b|^connector\b|^north sea trail|^nordsjöleden|^nordsøstien", re.IGNORECASE
)
SKYDD = {"lean_to", "basic_hut", "weather_shelter"}
STUGTAGGAR = [("tourism", "alpine_hut"), ("tourism", "wilderness_hut"), ("amenity", "shelter")]
TOLERANS = 0.0001  # grader, ungefär 5-10 m, för förenklingen av lederna
DECIMALER = 5

# Sätts i main till mappen resultat/ där osm-filerna ligger, så att den aldrig hamnar i repot.
MAPP = "resultat"


def logg(text):
    print(f"{time.strftime('%H:%M:%S')} {text}", flush=True)


def land_for(fil):
    namn = os.path.basename(fil).lower()
    for land in ("sweden", "norway", "finland", "denmark"):
        if land in namn:
            return {"sweden": "SE", "norway": "NO", "finland": "FI", "denmark": "DK"}[land]
    return namn


def taggar(obj):
    return {t.k: t.v for t in obj.tags}


# ---------- Pass 1: relationerna ----------


def las_relationer(fil):
    rel = {}
    for r in osmium.FileProcessor(fil, osmium.osm.RELATION):
        t = taggar(r)
        if t.get("type") not in ("route", "superroute") and t.get("route") not in ("hiking", "foot"):
            continue
        if t.get("route") not in ("hiking", "foot") and t.get("type") != "superroute":
            continue
        rel[r.id] = {
            "taggar": t,
            "vagar": [m.ref for m in r.members if m.type == "w"],
            "relationer": [m.ref for m in r.members if m.type == "r"],
        }
    return rel


def ar_led(r):
    t = r["taggar"]
    return t.get("route") == "hiking" and t.get("network") in NETWORK


def lednamn(t):
    """Ledens namn. Många etapper har bara var de börjar och slutar, och en del leder bara namnet på ett språk."""
    for k in ("name", "name:sv", "name:nb", "name:no"):
        if t.get(k):
            return t[k]
    return f"{t['from']} – {t['to']}" if t.get("from") and t.get("to") else None


def ar_europaled(namn):
    return bool(EUROPALED.search(namn or ""))


def huvudleder(rel):
    """Namnet på leden som varje etapp hör till. En led i en led i en led får den yttersta som har ett namn."""
    foralder = {}
    for pid, p in rel.items():
        for barn in p["relationer"]:
            # Europalederna innehåller andra leder som sina delar, så en vanlig led går före.
            if barn not in foralder or ar_europaled(lednamn(rel[foralder[barn]]["taggar"])):
                foralder[barn] = pid
    ut = {}
    for rid in rel:
        namn, sedda, p = None, {rid}, foralder.get(rid)
        while p is not None and p not in sedda:
            sedda.add(p)
            n = lednamn(rel[p]["taggar"])
            if n and not (namn and ar_europaled(n)):
                namn = n
            p = foralder.get(p)
        if namn:
            ut[rid] = namn
    return ut


def alla_huvudleder(rel):
    """Namnen på alla leder som varje etapp hör till. Padjelantaleden och Nordkalottleden delar till exempel etapper."""
    foraldrar = {}
    for pid, p in rel.items():
        for barn in p["relationer"]:
            foraldrar.setdefault(barn, []).append(pid)

    def yttersta(rid, sedda):
        ut = set()
        for p in foraldrar.get(rid, []):
            if p in sedda:
                continue
            n = lednamn(rel[p]["taggar"])
            ut |= yttersta(p, sedda | {p}) or ({n} if n and not ar_europaled(n) else set())
        return ut

    return {rid: sorted(yttersta(rid, {rid})) for rid in rel if rid in foraldrar}


def alla_vagar(rel, rid, sedda=None):
    """Vägarna i en relation, också genom relationer i relationen (som en superroute)."""
    sedda = sedda if sedda is not None else set()
    if rid in sedda or rid not in rel:
        return []
    sedda.add(rid)
    ut = list(rel[rid]["vagar"])
    for barn in rel[rid]["relationer"]:
        ut.extend(alla_vagar(rel, barn, sedda))
    return ut


# ---------- Pass 2 och 3: vägar och noder ----------


def las_vagar(fil, ids):
    vagar = {}
    if not ids:
        return vagar
    for w in osmium.FileProcessor(fil, osmium.osm.WAY).with_filter(osmium.filter.IdFilter(ids)):
        vagar[w.id] = [n.ref for n in w.nodes]
    return vagar


def las_stugvagar(fil):
    ut = {}
    for w in osmium.FileProcessor(fil, osmium.osm.WAY).with_filter(osmium.filter.TagFilter(*STUGTAGGAR)):
        ut[w.id] = {"taggar": taggar(w), "noder": [n.ref for n in w.nodes]}
    return ut


def las_noder(fil, ids):
    pos = {}
    if not ids:
        return pos
    for n in osmium.FileProcessor(fil, osmium.osm.NODE).with_filter(osmium.filter.IdFilter(ids)):
        if n.location.valid():
            pos[n.id] = (n.location.lon, n.location.lat)
    return pos


def las_stugnoder(fil):
    ut = {}
    for n in osmium.FileProcessor(fil, osmium.osm.NODE).with_filter(osmium.filter.TagFilter(*STUGTAGGAR)):
        if n.location.valid():
            ut[n.id] = {"taggar": taggar(n), "punkt": (n.location.lon, n.location.lat)}
    return ut


# ---------- Förenkling ----------


def forenkla(punkter, tol):
    """Douglas-Peucker utan rekursion."""
    if len(punkter) < 3:
        return punkter
    behall = [False] * len(punkter)
    behall[0] = behall[-1] = True
    stack = [(0, len(punkter) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = punkter[a], punkter[b]
        dx, dy = x2 - x1, y2 - y1
        langd = math.hypot(dx, dy)
        storst, index = 0.0, -1
        for i in range(a + 1, b):
            x, y = punkter[i]
            d = math.hypot(x - x1, y - y1) if langd == 0 else abs(dy * x - dx * y + x2 * y1 - y2 * x1) / langd
            if d > storst:
                storst, index = d, i
        if storst > tol and index > 0:
            behall[index] = True
            stack.append((a, index))
            stack.append((index, b))
    return [p for p, k in zip(punkter, behall) if k]


def avrunda(p):
    return [round(p[0], DECIMALER), round(p[1], DECIMALER)]


# ---------- Stugor ----------


def stugtyp(t):
    if t.get("tourism") == "alpine_hut":
        return "stuga"
    if t.get("tourism") == "wilderness_hut":
        return "obemannad_stuga"
    if t.get("amenity") == "shelter" and t.get("shelter_type") in SKYDD:
        return "skydd_" + t["shelter_type"]
    return None


def stugegenskaper(t, typ):
    return {
        "namn": t.get("name"),
        "typ": typ,
        "agare": t.get("operator"),
        "baddar": t.get("beds"),
        "hemsida": t.get("website") or t.get("contact:website") or t.get("url"),
    }


# ---------- Ett land ----------


def ett_land(fil):
    land = land_for(fil)
    logg(f"{land}: läser relationer ur {os.path.basename(fil)}")
    rel = las_relationer(fil)
    leder = [rid for rid, r in rel.items() if ar_led(r)]
    vag_ids = set()
    for rid in leder:
        vag_ids.update(alla_vagar(rel, rid))
    logg(f"{land}: {len(leder)} leder med {len(vag_ids)} vägar, läser vägarna")
    vagar = las_vagar(fil, vag_ids)
    logg(f"{land}: läser stugor och skydd som ytor")
    stugvagar = las_stugvagar(fil)
    nod_ids = set()
    for noder in vagar.values():
        nod_ids.update(noder)
    for s in stugvagar.values():
        nod_ids.update(s["noder"])
    logg(f"{land}: läser {len(nod_ids)} noder")
    pos = las_noder(fil, nod_ids)
    logg(f"{land}: läser stugor och skydd som punkter")
    stugnoder = las_stugnoder(fil)

    return land, rel, leder, vagar, pos, stugvagar, stugnoder


# ---------- Huvudprogrammet ----------


def nio_lederna(alla_rel, land_per_rel):
    ut = {}
    for namn, varianter in NIO.items():
        traffar = []
        for rid, r in alla_rel.items():
            t = r["taggar"]
            if any(v.lower() in (t.get("name") or "").lower() for v in varianter):
                traffar.append(
                    {
                        "id": rid,
                        "namn": t.get("name"),
                        "type": t.get("type"),
                        "route": t.get("route"),
                        "network": t.get("network"),
                        "vagar": len(r["vagar"]),
                        "relationer_i": len(r["relationer"]),
                        "foralder": [p for p, pr in alla_rel.items() if rid in pr["relationer"]],
                        "land": sorted(land_per_rel.get(rid, [])),
                        "kommer_med": ar_led(r),
                    }
                )
        ut[namn] = {"hittad": bool(traffar), "kommer_med": any(x["kommer_med"] for x in traffar), "relationer": traffar}
    return ut


def skriv_sakert(sokvag, data_bytes):
    tmp = sokvag + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data_bytes)
    os.replace(tmp, sokvag)


def main(filer):
    if not filer:
        sys.exit("Ange filerna, till exempel: python osm_leder.py sweden-latest.osm.pbf norway-latest.osm.pbf")
    for f in filer:
        if not os.path.isfile(f):
            sys.exit(f"Filen finns inte: {f}")
    global MAPP
    MAPP = os.path.join(os.path.dirname(os.path.abspath(filer[0])), "resultat")
    os.makedirs(MAPP, exist_ok=True)
    start = time.time()

    alla_rel, land_per_rel, ledgeometri, stugor = {}, {}, {}, {}
    for fil in filer:
        land, rel, leder, vagar, pos, stugvagar, stugnoder = ett_land(fil)
        for rid, r in rel.items():
            alla_rel.setdefault(rid, r)
            land_per_rel.setdefault(rid, set()).add(land)
        for rid in leder:
            linjer = ledgeometri.setdefault(rid, {})
            for wid in alla_vagar(rel, rid):
                if wid in linjer or wid not in vagar:
                    continue
                punkter = [pos[n] for n in vagar[wid] if n in pos]
                if len(punkter) >= 2:
                    linjer[wid] = punkter
        for wid, s in stugvagar.items():
            typ = stugtyp(s["taggar"])
            punkter = [pos[n] for n in s["noder"] if n in pos]
            if typ and punkter:
                mitt = (sum(p[0] for p in punkter) / len(punkter), sum(p[1] for p in punkter) / len(punkter))
                stugor.setdefault(f"w{wid}", (s["taggar"], typ, mitt, set()))[3].add(land)
        for nid, s in stugnoder.items():
            typ = stugtyp(s["taggar"])
            if typ:
                stugor.setdefault(f"n{nid}", (s["taggar"], typ, s["punkt"], set()))[3].add(land)

    leder_ids = [rid for rid, r in alla_rel.items() if ar_led(r)]
    if not leder_ids:
        sys.exit("Inga leder hittades. Inget skrevs, det gamla resultatet ligger kvar.")

    nio = nio_lederna(alla_rel, land_per_rel)
    forra = os.path.join(MAPP, "resultat.json")
    if os.path.isfile(forra):
        try:
            gammal = json.load(open(forra, encoding="utf-8"))
            saknas = [n for n, v in gammal.get("nio_lederna", {}).items() if v.get("kommer_med") and not nio.get(n, {}).get("kommer_med")]
        except (OSError, ValueError):
            saknas = []
        if saknas:
            sys.exit(f"Leder som fanns förra gången saknas nu: {', '.join(saknas)}. Inget skrevs.")

    # GeoJSON för lederna, råa och förenklade
    led_set = set(leder_ids)
    huvudled = huvudleder(alla_rel)
    alla_huvud = alla_huvudleder(alla_rel)

    def ledfeatures(forenklad):
        ut = []
        for rid in leder_ids:
            barn = alla_rel[rid]["relationer"]
            # En superroute vars delar alla är egna leder ritas inte en gång till.
            if barn and not alla_rel[rid]["vagar"] and all(b in led_set for b in barn):
                continue
            linjer = [l for l in ledgeometri.get(rid, {}).values()]
            if not linjer:
                continue
            if forenklad:
                linjer = [forenkla(l, TOLERANS) for l in linjer]
            koord = [[avrunda(p) for p in l] for l in linjer]
            t = alla_rel[rid]["taggar"]
            ut.append(
                {
                    "type": "Feature",
                    "properties": {"id": rid, "namn": lednamn(t), "huvudled": huvudled.get(rid), "huvudleder": alla_huvud.get(rid, []), "network": t.get("network"), "land": sorted(land_per_rel[rid])},
                    "geometry": {"type": "MultiLineString", "coordinates": koord},
                }
            )
        return ut

    attribution = "© OpenStreetMap-bidragsgivarna, ODbL, https://www.openstreetmap.org/copyright"
    leder_raa = json.dumps({"type": "FeatureCollection", "attribution": attribution, "features": ledfeatures(False)}, ensure_ascii=False, separators=(",", ":")).encode()
    leder_fc = {"type": "FeatureCollection", "attribution": attribution, "features": ledfeatures(True)}
    leder_bytes = json.dumps(leder_fc, ensure_ascii=False, separators=(",", ":")).encode()
    stug_fc = {
        "type": "FeatureCollection",
        "attribution": attribution,
        "features": [
            {"type": "Feature", "properties": {"id": k, **stugegenskaper(t, typ), "land": sorted(l)}, "geometry": {"type": "Point", "coordinates": avrunda(p)}}
            for k, (t, typ, p, l) in stugor.items()
        ],
    }
    stug_bytes = json.dumps(stug_fc, ensure_ascii=False, separators=(",", ":")).encode()

    # Siffrorna
    per_land_leder = {}
    for rid in leder_ids:
        n = alla_rel[rid]["taggar"].get("network")
        for land in land_per_rel[rid]:
            per_land_leder.setdefault(land, {}).setdefault(n, 0)
            per_land_leder[land][n] += 1
    utan_geometri = [rid for rid in leder_ids if not ledgeometri.get(rid)]
    per_land_stugor = {}
    falt = {"namn": 0, "agare": 0, "baddar": 0, "hemsida": 0}
    for t, typ, p, l in stugor.values():
        e = stugegenskaper(t, typ)
        for k in falt:
            if e[k]:
                falt[k] += 1
        for land in l:
            per_land_stugor.setdefault(land, {}).setdefault(typ, 0)
            per_land_stugor[land][typ] += 1
    andra_natverk = {}
    for r in alla_rel.values():
        t = r["taggar"]
        if t.get("route") == "hiking" and t.get("network") not in NETWORK:
            n = t.get("network") or "(saknas)"
            andra_natverk[n] = andra_natverk.get(n, 0) + 1

    resultat = {
        "skapad": time.strftime("%Y-%m-%d %H:%M"),
        # Dagen filerna laddades ner, inte dagen skriptet kördes.
        "hamtad": time.strftime("%Y-%m-%d", time.localtime(min(os.path.getmtime(f) for f in filer))),
        "filer": [{"fil": os.path.basename(f), "byte": os.path.getsize(f)} for f in filer],
        "sekunder": round(time.time() - start),
        "nio_lederna": nio,
        "leder": {
            "totalt": len(leder_ids),
            "per_land_och_network": per_land_leder,
            "utan_geometri": len(utan_geometri),
            "vandringsrelationer_med_annat_network": andra_natverk,
            "superroutes": sum(1 for r in alla_rel.values() if r["taggar"].get("type") == "superroute"),
        },
        "stugor": {"totalt": len(stugor), "per_land_och_typ": per_land_stugor, "med_falt": falt},
        "storlek_byte": {
            "leder_utan_forenkling": len(leder_raa),
            "leder_utan_forenkling_gzip": len(gzip.compress(leder_raa)),
            "leder": len(leder_bytes),
            "leder_gzip": len(gzip.compress(leder_bytes)),
            "stugor": len(stug_bytes),
            "stugor_gzip": len(gzip.compress(stug_bytes)),
        },
        "forenkling_grader": TOLERANS,
    }

    skriv_sakert(os.path.join(MAPP, "leder.geojson"), leder_bytes)
    skriv_sakert(os.path.join(MAPP, "stugor.geojson"), stug_bytes)
    skriv_sakert(forra, json.dumps(resultat, ensure_ascii=False, indent=2).encode())
    logg(f"Klart på {resultat['sekunder']} s. {len(leder_ids)} leder och {len(stugor)} stugor och skydd. Se resultat/resultat.json")


if __name__ == "__main__":
    main(sys.argv[1:])
