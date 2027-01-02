"""Build a review queue from a Geofabrik Morocco PBF and optional initial GeoJSON bundle.

python -m pip install osmium shapely
python scripts/camping/refresh.py --pbf /tmp/ma.osm.pbf --out /tmp/review.json
Supply --download to refresh the PBF and --initial PATH to compare a Camping-Project.txt export.
No writes to MongoDB. Authorize new facts before publishing. OSM data © OpenStreetMap contributors, ODbL.
"""
import argparse
import json
import math
import os
from pathlib import Path
import re
import shutil
import time
import unicodedata
import urllib.request
from datetime import date

import osmium as osm
from shapely.geometry import shape, Point
from shapely.prepared import prep

SOURCE = "https://download.geofabrik.de/africa/morocco-latest.osm.pbf"
BUNDLE = Path(__file__).resolve().parents[2] / "data/camping.json"


def refresh(path):
    # Geofabrik publishes daily. Never run a bulk discovery job on a visitor request.
    if path.exists() and time.time() - path.stat().st_mtime < 86400:
        return
    temp = path.with_suffix(".partial")
    req = urllib.request.Request(SOURCE, headers={"User-Agent": "MoroccanTripCamping/1.0 (https://www.moroccantrip.net/camping)"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=150) as res, temp.open("wb") as out:
                shutil.copyfileobj(res, out)
                length = res.headers.get("Content-Length")
                if length and out.tell() != int(length):
                    raise IOError("Incomplete PBF")
            os.replace(temp, path)
            return
        except OSError:
            temp.unlink(missing_ok=True)
            if attempt == 2:
                raise
            time.sleep(15 * 2**attempt)


def extract(path):
    geometry = osm.geom.GeoJSONFactory()
    areas = osm.FileProcessor(str(path)).with_locations("flex_mem").with_areas()
    areas = areas.with_filter(osm.filter.EntityFilter(osm.osm.AREA)).with_filter(osm.filter.KeyFilter("ISO3166-2"))
    regions = {int(a.tags["ISO3166-2"][-2:]): prep(shape(json.loads(geometry.create_multipolygon(a))))
               for a in areas if a.tags.get("admin_level") == "4" and a.tags.get("ISO3166-2", "").startswith("MA-")}
    if set(regions) != set(range(1, 13)):
        raise ValueError("Incomplete region boundaries")
    sites, towns = [], []
    features = osm.FileProcessor(str(path)).with_locations("flex_mem").with_filter(osm.filter.KeyFilter("tourism", "place", "camping"))
    for x in features:
        t = x.tags
        if not t.get("name") or x.is_relation():
            continue
        if x.is_node() and t.get("place") in ("town", "city", "village"):
            towns.append((x.location.lon, x.location.lat, t.get("name:fr") or t["name"], t.get("name:ar", "")))
        if not (t.get("tourism") in ("camp_site", "caravan_site") or t.get("camping") == "yes"
                or t.get("tourism") in ("hotel", "guest_house", "chalet") and re.search(r"\bcamp\b|glamping|bivouac|camping", t["name"], re.I)):
            continue
        if t.get("access") in ("private", "no") or t.get("disused") == "yes" or re.search(r"ferm[ée]|closed|bivouac (libre|possible)|^camp(ing)?$", t["name"], re.I):
            continue
        if x.is_node():
            lon, lat = x.location.lon, x.location.lat
        else:
            if not x.nodes or not all(n.location.valid() for n in x.nodes):
                continue
            lon, lat = [(min(v) + max(v)) / 2 for v in ([n.location.lon for n in x.nodes], [n.location.lat for n in x.nodes])]
        region = next((k for k, poly in regions.items() if poly.contains(Point(lon, lat))), None)
        if region:
            sites.append((("node/" if x.is_node() else "way/") + str(x.id), lon, lat, region, dict(t)))
    return towns, sites


def key(name):
    return re.sub(r"[^\w]", "", unicodedata.normalize("NFKD", name).casefold())


def prepare(pbf, initial):
    old = json.loads(BUNDLE.read_text())
    known = {x["osm"]: x for x in old if "osm" in x}
    merged = set()
    if initial:
        sections = re.split(r"===== FILE (.*?) =====\r?\n", initial.read_text())
        data = json.loads(dict(zip(sections[1::2], sections[2::2]))["Camping-Maroc.geojson"])
        for f in data["features"]:
            if f["id"] in known:
                merged.update(f["properties"]["sources"])
    towns, sites = extract(pbf)
    queue, changes = [], []
    for osm_id, lng, lat, region, tags in sites:
        name = tags["name"]
        if osm_id in known:
            existing = known[osm_id]
            if name != existing["name"] or abs(lng-existing["lng"])+abs(lat-existing["lat"]) > .0002:
                changes.append({"osm": osm_id, "slug": existing["slug"], "candidate": [name, lng, lat]})
            continue
        if osm_id in merged:
            continue
        def km(x, y):
            return math.hypot((x-lng)*111*math.cos(math.radians(lat)), (y-lat)*111)
        if any(km(s["lng"], s["lat"]) < (.04 if key(name) != key(s["name"]) else 4) for s in old+queue):
            continue
        _, _, city, arabic = min(towns, key=lambda r: km(*r[:2]))
        features = [v for k, v in {"tents":"tent", "caravans":"caravan", "drinking_water":"water",
                    "toilets":"toilets", "power_supply":"electricity", "wheelchair":"access"}.items() if tags.get(k)=="yes"]
        if tags.get("internet_access") == "wlan":
            features.append("wifi")
        raw = re.sub(r"[\s.()-]", "", tags.get("contact:phone") or tags.get("phone", ""))
        phone = re.sub(r"^(?:0|212|\+212|00212)(?=[567]\d{8}$)", "+212", raw)
        # Never infer WhatsApp, permission to reuse a photograph, or current opening.
        queue.append(dict(slug="camp-"+osm_id.replace("/", "-"), osm=osm_id, name=name, lat=lat, lng=lng,
                          region=region, city=city, cityAr=arabic, features=features,
                          source="https://www.openstreetmap.org/"+osm_id, checked=date.today().isoformat(),
                          status="draft", verified=False, phoneVerified=False, photos=[], rates=[],
                          phone=phone if re.fullmatch(r"\+212[567]\d{8}", phone) else ""))
    return queue, changes


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--pbf", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--initial", type=Path)
    p.add_argument("--download", action="store_true")
    args = p.parse_args()
    if args.out.resolve() == BUNDLE.resolve():
        p.error("Choose a separate review queue")
    if args.download:
        refresh(args.pbf)
    new, changed = prepare(args.pbf, args.initial)
    args.out.write_text(json.dumps(new, ensure_ascii=False, indent=2))
    args.out.with_suffix(".changes.json").write_text(json.dumps(changed, ensure_ascii=False, indent=2))
    print(f"{len(new)} candidates, {len(changed)} changes for manual review")
