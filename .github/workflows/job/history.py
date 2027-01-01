"""Keeps every day's prices as one CSV file per day in data/days."""

import csv
import os
from datetime import date, timedelta
from pathlib import Path

DAYS = Path(os.environ.get("DATA_DIR", Path(__file__).parent.parent / "data")) / "days"
# price is rupees per quintal (100 kg), as the feed reports it
FIELDS = ["state", "district", "market_id", "market", "crop", "price", "tonnes"]


def path(day):
    return DAYS / f"{day}.csv"


def read(day):
    if not path(day).exists():
        return []
    with path(day).open(newline="", encoding="utf-8") as file:
        return list(csv.DictReader(file))


def write(day, rows):
    DAYS.mkdir(parents=True, exist_ok=True)
    rows = sorted(rows, key=lambda r: [r[f] for f in FIELDS])
    with path(day).open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def merge(day, fresh):
    """fresh maps a state code to its rows. A state with no fresh rows keeps its old ones."""
    got = {state for state, rows in fresh.items() if rows}
    kept = [r for r in read(day) if r["state"] not in got]
    rows = kept + [{"state": state, **r} for state in got for r in fresh[state]]
    write(day, rows)
    return rows


def load(last, count):
    """Every saved row from the given number of days up to and including last."""
    out = []
    for back in range(count):
        day = last - timedelta(days=back)
        out += [{**r, "date": day, "price": float(r["price"]), "tonnes": float(r["tonnes"])} for r in read(day)]
    return out


def latest_day():
    """The newest day that has any prices."""
    for file in sorted(DAYS.glob("*.csv"), reverse=True):
        day = date.fromisoformat(file.stem)
        if read(day):
            return day
    return None
