"""Turns the saved history into the small JSON files the app reads."""

import json
import os
import re
from collections import defaultdict
from datetime import timedelta
from pathlib import Path
from statistics import median

from config import CROPS

PUBLIC = Path(os.environ.get("PUBLIC_DIR", Path(__file__).parent.parent / "public"))

RECENT = 7       # a state's latest price may be this many days old
NORMAL = 30      # "usual" looks back this many days
MIN_DAYS = 5     # a mandi needs this many past days before it has a "usual"
MIN_MANDIS = 3   # fewer mandis than this cannot make a price spike
SPIKE = 20       # percent. Keep the same as SPIKE in web/src/app/format.ts
TYPO = 5         # ignore prices this many times above or below the typical one


def weighted(pairs):
    """Average of (value, weight). Falls back to a plain average if nothing was weighed."""
    total = sum(w for _, w in pairs)
    return sum(v * w for v, w in pairs) / total if total else sum(v for v, _ in pairs) / len(pairs)


def drop_typos(rows):
    if not rows:
        return rows
    typical = median(r["price"] for r in rows)
    return [r for r in rows if typical / TYPO <= r["price"] <= typical * TYPO]


def summarise(rows):
    """One crop in one state. Prices become rupees per kg."""
    day = max(r["date"] for r in rows)
    today, past = [r for r in rows if r["date"] == day], defaultdict(lambda: defaultdict(list))
    for r in rows:
        if day - timedelta(days=NORMAL) <= r["date"] < day:
            past[r["market_id"]][r["date"]].append((r["price"], r["tonnes"]))

    # Compare each mandi with its own past. Comparing whole states would show a false
    # jump whenever a large, cheap mandi skips a day.
    changes, mandis = [], set()
    for r in today:
        days = past.get(r["market_id"], {})
        if len(days) >= MIN_DAYS:
            usual = median(weighted(pairs) for pairs in days.values())
            changes.append((r["price"] / usual, r["tonnes"]))
            mandis.add(r["market_id"])

    price = weighted([(r["price"], r["tonnes"]) for r in today]) / 100
    tonnes = sum(r["tonnes"] for r in today)
    # The "usual" must rest on at least half of what was sold.
    enough = changes and sum(t for _, t in changes) >= tonnes / 2
    normal = price / weighted(changes) if enough else None
    return {
        "price": round(price, 1), "normal": round(normal, 1) if normal else None,
        "tonnes": round(tonnes, 1), "mandis": len({r["market_id"] for r in today}),
        "compared": len(mandis) if normal else 0, "date": str(day),
    }


def short(market):
    """'Hassan APMC' and 'APMC Hubballi' become 'Hassan' and 'Hubballi'."""
    name = re.sub(r"^APMC\s+|\s+APMC$", "", market)
    return re.sub(r"\s*\(\s*", " (", re.sub(r"\s+\)", ")", name)).strip()


def split(rows, state_day):
    """One crop in one state, as {district: [[mandi, price, tonnes, usual, date], ...]}.

    Each mandi shows its newest price. usual is null without enough history, and the
    date is null when it is the same day as the state's own price.
    """
    markets = defaultdict(list)
    for r in rows:
        markets[r["market_id"]].append(r)
    out = defaultdict(list)
    for mandi in markets.values():
        day = max(r["date"] for r in mandi)
        today, days = [r for r in mandi if r["date"] == day], defaultdict(list)
        for r in mandi:
            if day - timedelta(days=NORMAL) <= r["date"] < day:
                days[r["date"]].append((r["price"], r["tonnes"]))
        usual = median(weighted(pairs) for pairs in days.values()) if len(days) >= MIN_DAYS else None
        out[today[0]["district"] or "Other"].append([
            short(today[0]["market"]),
            round(weighted([(r["price"], r["tonnes"]) for r in today]) / 100, 1),
            round(sum(r["tonnes"] for r in today), 1),
            round(usual / 100, 1) if usual else None,
            None if str(day) == state_day else str(day),
        ])
    return {district: sorted(out[district]) for district in sorted(out)}


def percent(s):
    return round((s["price"] / s["normal"] - 1) * 100) if s["normal"] else 0


def headline(name, verb, states, names):
    solid = [code for code, s in states.items() if s["compared"] >= MIN_MANDIS]
    if solid:
        high, low = max(solid, key=lambda c: percent(states[c])), min(solid, key=lambda c: percent(states[c]))
        if percent(states[high]) >= SPIKE:
            return f"{name} {verb} up {percent(states[high])}% in {names[high]}."
        if percent(states[low]) <= -SPIKE:
            return f"{name} {verb} {-percent(states[low])}% cheaper than usual in {names[low]}."
    top = max(states, key=lambda c: states[c]["tonnes"])
    return f"{names[top]} sells the most {name.lower()}."


def build(rows, last, names):
    """Returns (index, crop files, mandi files). rows is the history up to and including last."""
    groups = defaultdict(list)
    for r in rows:
        groups[r["crop"]].append(r)

    files, mandis, listed = {}, {}, []
    for crop, name, verb, _ in CROPS:
        by_state = defaultdict(list)
        for r in drop_typos(groups[crop]):
            by_state[r["state"]].append(r)
        states, mandis[crop] = {}, {}
        for code, state_rows in sorted(by_state.items()):
            if code in names and max(r["date"] for r in state_rows) > last - timedelta(days=RECENT):
                states[code] = summarise(state_rows)
                newest = [r for r in state_rows if r["date"] > last - timedelta(days=RECENT)]
                seen = {r["market_id"] for r in newest}
                mandis[crop][code] = split([r for r in state_rows if r["market_id"] in seen], states[code]["date"])
        out = {"id": crop, "name": name, "date": str(last), "states": states}
        files[crop] = out
        if not states:
            continue
        price = weighted([(s["price"], s["tonnes"]) for s in states.values()])
        known = [(s["price"] / s["normal"], s["tonnes"]) for s in states.values() if s["normal"]]
        out["price"] = round(price, 1)
        out["normal"] = round(price / weighted(known), 1) if known else None
        out["headline"] = headline(name, verb, states, names)

        entry = {"id": crop, "name": name, "price": out["price"], "normal": out["normal"]}
        spikes = {c: percent(s) for c, s in states.items() if s["compared"] >= MIN_MANDIS and percent(s) >= SPIKE}
        if spikes:
            code = max(spikes, key=spikes.get)
            entry["spike"] = {"code": code, "up": spikes[code]}
        listed.append(entry)

    if not listed:
        raise SystemExit("There are no recent prices to show, so the app files were left alone.")
    first = max(listed, key=lambda e: e.get("spike", {}).get("up", 0))  # the first listed if no spikes
    reporting = len({code for f in files.values() for code in f["states"]})
    return {"date": str(last), "open": first["id"], "reporting": reporting, "crops": listed}, files, mandis


def publish(rows, last):
    names = {code: shape[1] for code, shape in json.loads((PUBLIC / "map.json").read_text("utf-8")).items()}
    index, files, mandis = build(rows, last, names)

    # A sudden loss of half the states means something broke, so keep the last good files.
    index_file = PUBLIC / "data" / "index.json"
    before = json.loads(index_file.read_text("utf-8")) if index_file.exists() else {}
    if not before.get("sample") and index["reporting"] < before.get("reporting", 0) / 2:
        raise SystemExit(f"Only {index['reporting']} states reported, down from {before['reporting']}. App files left alone.")

    for folder, group in (("crops", files), ("mandis", mandis)):
        (PUBLIC / "data" / folder).mkdir(parents=True, exist_ok=True)
        for crop, out in group.items():
            text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
            (PUBLIC / "data" / folder / f"{crop}.json").write_text(text + "\n", "utf-8")
    index_file.write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", "utf-8")
    return index, files
