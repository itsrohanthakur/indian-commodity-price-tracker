"""Works out each day's price over the past six months, for the price calendar.

A plain daily average would jump on Sundays, when many mandis are closed. So each day is
compared through the mandis it shares with other days: a price is the mandi's own level
times the day's level, and only the day's level is kept. The result is scaled so that the
newest day matches the price the app shows.
"""

import json
import math
from collections import Counter, defaultdict
from datetime import date, timedelta

import build
import history
from config import CROPS

DAYS = 26 * 7     # how far back the calendar goes
MIN_DAYS = 5      # a mandi needs this many days to take part
THIN = 0.1        # leave out days with less than this share of the usual number of mandis
ROUNDS, CLOSE = 300, 0.00005


def points(last):
    """{crop: [(state, mandi, days before last, log price, weight), ...]}, one per mandi and day."""
    out = defaultdict(list)
    for back in range(DAYS):
        groups = defaultdict(list)
        for r in history.read(last - timedelta(days=back)):
            groups[r["crop"]].append({**r, "price": float(r["price"]), "tonnes": float(r["tonnes"])})
        for crop, rows in groups.items():
            mandis = defaultdict(list)
            for r in build.drop_typos(rows):
                mandis[r["state"], r["market_id"]].append((r["price"], r["tonnes"]))
            for (state, mandi), pairs in mandis.items():
                # The square root stops a few huge mandis from deciding everything.
                weight = math.sqrt(sum(t for _, t in pairs)) + 0.05
                out[crop].append((state, mandi, back, math.log(build.weighted(pairs)), weight))
    return out


def joined(rows, start):
    """Only the rows linked to the starting day through shared mandis. Others can't be compared."""
    by_day, by_mandi = defaultdict(set), defaultdict(set)
    for _, mandi, back, *_ in rows:
        by_day[back].add(mandi)
        by_mandi[mandi].add(back)
    seen, todo = {start}, [start]
    while todo:
        for mandi in by_day[todo.pop()]:
            new = by_mandi.pop(mandi, set()) - seen
            seen |= new
            todo += new
    return [r for r in rows if r[2] in seen]


def series(rows, price, at):
    """Prices per kg, oldest first and ending on the app's date. None means no report.

    price is what the app shows, and at is how many days before the app's date it is from.
    """
    count = Counter(r[1] for r in rows)
    rows = [r for r in rows if count[r[1]] >= MIN_DAYS and r[2] >= at]
    if not any(r[2] == at for r in rows):
        return None
    sizes = Counter(r[2] for r in rows)
    usual = sorted(sizes.values())[len(sizes) // 2]
    rows = joined([r for r in rows if r[2] == at or sizes[r[2]] >= usual * THIN], at)

    mandi_level, day_level = {}, defaultdict(float)
    for _ in range(ROUNDS):
        total, weight = defaultdict(float), defaultdict(float)
        for _, mandi, back, value, w in rows:
            total[mandi] += (value - day_level[back]) * w
            weight[mandi] += w
        mandi_level = {k: total[k] / weight[k] for k in total}
        total, weight = defaultdict(float), defaultdict(float)
        for _, mandi, back, value, w in rows:
            total[back] += (value - mandi_level[mandi]) * w
            weight[back] += w
        new = {k: total[k] / weight[k] for k in total}
        moved = max(abs((new[k] - new[at]) - (day_level[k] - day_level[at])) for k in new)
        day_level = defaultdict(float, new)
        if moved < CLOSE:
            break
    oldest = max(new)
    return [round(price * math.exp(new[b] - new[at]), 1) if b in new else None for b in range(oldest, -1, -1)]


def publish(files, last):
    """files are the crop files from build.build. Writes public/data/trends."""
    folder = build.PUBLIC / "data" / "trends"
    folder.mkdir(parents=True, exist_ok=True)
    found = points(last)
    for crop, *_ in CROPS:
        states = files[crop]["states"]
        rows, by_state = found[crop], defaultdict(list)
        for r in rows:
            by_state[r[0]].append(r)
        out = {"date": str(last), "india": None, "states": {}}
        if states and rows:
            out["india"] = series(rows, files[crop]["price"], min(r[2] for r in rows))
        for code, s in states.items():
            line = series(by_state[code], s["price"], (last - date.fromisoformat(s["date"])).days)
            if line:
                out["states"][code] = line
        (folder / f"{crop}.json").write_text(json.dumps(out, separators=(",", ":")) + "\n", "utf-8")
