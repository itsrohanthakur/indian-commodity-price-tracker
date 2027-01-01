"""The daily job: fetch recent days, save them, rebuild the app's files.

    python job/update.py                 last 3 days, plus up to 5 missing older days
    python job/update.py --days 1        yesterday only
    python job/update.py --fill 30       fill in the whole past month
    python job/update.py --fetch none    rebuild the app files without fetching
"""

import argparse
import os
import sys
from datetime import datetime, timedelta, timezone

import build
import feed
import history
import trend
from config import CROPS, STATES

INDIA = timezone(timedelta(hours=5, minutes=30))
GIVE_UP = 6  # failed requests in a row

report = []


def say(text=""):
    print(text, flush=True)
    report.append(text)


def days_to_fetch(today, days, fill):
    recent = [today - timedelta(days=n) for n in range(1, days + 1)]
    older = [today - timedelta(days=n) for n in range(days + 1, build.NORMAL + 2)]
    return recent + [d for d in older if not history.path(d).exists()][:fill]


def collect(days):
    skipped, in_a_row = set(), 0
    for day in days:
        fresh, failed = {}, []
        for state_id, code in STATES.items():
            try:
                rows, odd = feed.fetch(state_id, day)
                fresh.setdefault(code, []).extend(rows)
                skipped |= odd
                in_a_row = 0
            except feed.FeedError as error:
                failed.append(code)
                in_a_row += 1
                print(f"{day} {code}: {error}", flush=True)
                if in_a_row == GIVE_UP:
                    raise SystemExit(f"{GIVE_UP} requests failed in a row, so the job stopped. Last error: {error}")
        # Daman & Diu and Dadra & Nagar Haveli share a code. If one failed, keep the old rows.
        for code in failed:
            fresh.pop(code, None)
        saved = history.merge(day, fresh)
        note = f", failed: {', '.join(failed)}" if failed else ""
        say(f"- {day}: {len(saved)} prices from {len({r['state'] for r in saved})} states{note}")
    for name in sorted(skipped):
        say(f"- Not used: {name}")


def table(index, files):
    say("\n| Vegetable | Per kg | Usual | States | Mandis | Headline |\n|---|---|---|---|---|---|")
    for entry in index["crops"]:
        f = files[entry["id"]]
        usual = f"₹{entry['normal']}" if entry["normal"] else "not yet"
        mandis = sum(s["mandis"] for s in f["states"].values())
        say(f"| {entry['name']} | ₹{entry['price']} | {usual} | {len(f['states'])} | {mandis} | {f['headline']} |")
    missing = [name for crop, name, _, _ in CROPS if not files[crop]["states"]]
    if missing:
        say(f"\nNo prices this week: {', '.join(missing)}")
    seen = {code for f in files.values() for code in f["states"]}
    say(f"\nStates with no report this week: {', '.join(sorted(set(STATES.values()) - seen)) or 'none'}")


def main():
    parser = argparse.ArgumentParser(description="Fetch mandi prices and rebuild the app's files.")
    parser.add_argument("--days", type=int, default=3, help="recent days to fetch again, as mandis report late")
    parser.add_argument("--fill", type=int, default=5, help="most older, missing days to fetch")
    parser.add_argument("--fetch", choices=["all", "none"], default="all")
    options = parser.parse_args()
    if not (1 <= options.days <= 31 and 0 <= options.fill <= 31):
        parser.error("--days must be 1 to 31, and --fill 0 to 31")

    say("# Mandi prices\n")
    today = datetime.now(INDIA).date()
    if options.fetch == "all":
        collect(days_to_fetch(today, options.days, options.fill))

    last = history.latest_day()
    if not last:
        raise SystemExit("No prices have been saved yet.")
    rows = history.load(last, build.NORMAL + build.RECENT)
    index, files = build.publish(rows, last)
    trend.publish(files, last)
    say(f"\nThe app now shows **{last}**, with {index['reporting']} states reporting.")
    table(index, files)


if __name__ == "__main__":
    try:
        main()
    except (SystemExit, feed.FeedClosed) as stop:
        if isinstance(stop, SystemExit) and not isinstance(stop.code, str):
            raise
        say(f"\n**Stopped:** {stop}")
        sys.exit(1)
    finally:
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as file:
                file.write("\n".join(report) + "\n")
