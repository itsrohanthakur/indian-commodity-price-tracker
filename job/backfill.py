"""Fetches older days into data/days, newest first. Days already saved are skipped.

    python job/backfill.py --since 2026-07-01 --days 10

Run it again to carry on. It exits with 0 when there is more to do, and 3 when it has finished.
The app's files are not touched.
"""

import argparse
import sys
from datetime import date, datetime, timedelta

import feed
import history
import update

FINISHED = 3
EMPTY = 7  # this many days in a row with no prices means the feed's history has ended


def missing(since, today):
    days = [today - timedelta(days=n) for n in range(1, (today - since).days + 1)]
    return [d for d in days if not history.path(d).exists()]


def empty_run(day):
    """How many saved days in a row, from this one towards today, have no prices."""
    count = 0
    while history.path(day).exists() and not history.read(day):
        count, day = count + 1, day + timedelta(days=1)
    return count


def main():
    parser = argparse.ArgumentParser(description="Fetch older mandi prices.")
    parser.add_argument("--since", type=date.fromisoformat, required=True, help="oldest day to fetch, as 2026-07-01")
    parser.add_argument("--days", type=int, default=10, help="most days to fetch in this go")
    options = parser.parse_args()
    today = datetime.now(update.INDIA).date()
    if not 0 < (today - options.since).days <= 400:
        parser.error("--since must be a past date, at most 400 days ago")

    todo = missing(options.since, today)
    for day in todo[:options.days]:
        update.collect([day])
        if empty_run(day) >= EMPTY:
            for n in range(EMPTY):
                history.path(day + timedelta(days=n)).unlink()
            update.say(f"- No prices for {EMPTY} days in a row, so the feed's history seems to start after {day + timedelta(days=EMPTY - 1)}.")
            return FINISHED
    left = max(0, len(todo) - options.days)
    update.say(f"- {left} days left to fetch")
    return 0 if left else FINISHED


if __name__ == "__main__":
    try:
        sys.exit(main())
    except feed.FeedClosed as stop:
        sys.exit(f"Stopped: {stop}")
