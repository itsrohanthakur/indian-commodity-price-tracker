"""Draws one small district map per state into public/maps.

The maps only change if the districts do, so this is not part of the daily job.

    git clone --depth 1 https://github.com/udit-001/india-maps-data
    pip install shapely
    python tools/make_maps.py india-maps-data/geojson/india.geojson
"""

import json
import math
import re
import sys
from pathlib import Path

import shapely
from shapely.geometry import shape
from shapely.ops import polylabel

from district_names import NAMES

ROOT = Path(__file__).parent.parent
OUT = ROOT / "public" / "maps"
WIDTH, HEIGHT = 350, 420
DETAIL = 0.5  # smaller keeps more of the coastline, and makes bigger files


def plain(name):
    return re.sub(r"[^a-z]", "", name.lower())


def polygons(shape_):
    return [p for p in getattr(shape_, "geoms", [shape_]) if p.geom_type == "Polygon"]


def outline(shape_):
    parts = sorted(polygons(shape_), key=lambda p: -p.area)
    rings = [r for i, p in enumerate(parts) if i == 0 or p.area > 0.3 for r in [p.exterior, *p.interiors]]
    return "".join("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in list(r.coords)[:-1]) + "Z" for r in rings)


def draw(shapes):
    """Scales a state's districts to fit, keeping shared borders joined."""
    _, south, _, north = shapely.total_bounds(list(shapes.values()))
    squash = math.cos(math.radians((south + north) / 2))
    flat = {k: shapely.transform(s, lambda a: a * [squash, -1]) for k, s in shapes.items()}
    x0, y0, x1, y1 = shapely.total_bounds(list(flat.values()))
    scale = min(WIDTH / (x1 - x0), HEIGHT / (y1 - y0))
    flat = [shapely.transform(s, lambda a: (a - [x0, y0]) * scale) for s in flat.values()]
    simple = dict(zip(shapes, shapely.coverage_simplify(flat, DETAIL)))
    districts = {}
    for name, s in simple.items():
        big = max(polygons(s), key=lambda p: p.area)
        spot = polylabel(big, 0.5)
        districts[name] = [outline(s), round(spot.x, 1), round(spot.y, 1), round(spot.distance(big.exterior), 1)]
    return {"w": round((x1 - x0) * scale), "h": round((y1 - y0) * scale), "districts": districts}


def main(source):
    codes = {plain(v[1]): k for k, v in json.loads((ROOT / "public" / "map.json").read_text("utf-8")).items()}
    codes |= {plain("Andaman and Nicobar Islands"): "AN", plain("Dadra and Nagar Haveli and Daman and Diu"): "DN",
              plain("Jammu and Kashmir"): "JK"}
    states = {}
    for f in json.loads(Path(source).read_text("utf-8"))["features"]:
        code, name = codes[plain(f["properties"]["st_nm"])], f["properties"].get("district")
        if not name:
            continue  # an outline of the whole state
        fixed = shapely.MultiPolygon(polygons(shapely.make_valid(shape(f["geometry"]))))
        states.setdefault(code, {}).setdefault(name, []).append(fixed)

    OUT.mkdir(parents=True, exist_ok=True)
    for code, parts in sorted(states.items()):
        out = draw({name: shapely.union_all(list_) if len(list_) > 1 else list_[0] for name, list_ in parts.items()})
        # Every other spelling the feed uses, without spaces or capitals
        out["names"] = {plain(feed): name for feed, name in NAMES.get(code, {}).items()}
        wrong = set(out["names"].values()) - set(out["districts"])
        if wrong:
            raise SystemExit(f"{code}: not in the map data: {wrong}")
        (OUT / f"{code}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        print(code, len(out["districts"]), "districts", out["w"], "x", out["h"])


if __name__ == "__main__":
    main(sys.argv[1])
