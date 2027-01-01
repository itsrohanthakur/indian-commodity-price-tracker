"""Run with: python -m unittest discover job"""

import io
import json
import math
import tempfile
import unittest
import urllib.error
from datetime import date, datetime, timedelta
from pathlib import Path
from unittest import mock

import backfill
import build
import feed
import history
import trend

LAST = date(2026, 12, 31)
NAMES = {"KA": "Karnataka", "MH": "Maharashtra"}


def row(price, tonnes=10, back=0, market="m1", state="KA", crop="onion"):
    return {"state": state, "district": "", "market_id": market, "market": market, "crop": crop,
            "price": price, "tonnes": tonnes, "date": LAST - timedelta(days=back)}


def record(**changes):
    return {"mkt_id": 99, "mkt_name": "Bengaluru APMC", "cmdt_name": "Onion", "district_name": "Bengaluru",
            "modal_price_wt": "2037.96", "arrival_qty": "2184.70", "unit_name_price": "Rs./Quintal",
            "unit_name_arrival": "Metric Tonnes", **changes}


class Prices(unittest.TestCase):
    def test_big_mandis_count_for_more(self):
        s = build.summarise([row(2037.96, 2184.7, market="big"), row(3000, 0.6, market="small")])
        self.assertEqual(s["price"], 20.4)
        self.assertEqual(s["mandis"], 2)

    def test_no_usual_price_without_enough_history(self):
        s = build.summarise([row(2000)] + [row(1000, back=n) for n in range(1, 5)])
        self.assertIsNone(s["normal"])

    def test_usual_price_is_the_mandis_own_past(self):
        s = build.summarise([row(3000)] + [row(2000, back=n) for n in range(1, 11)])
        self.assertEqual((s["price"], s["normal"]), (30.0, 20.0))

    def test_a_missing_cheap_mandi_is_not_a_spike(self):
        past = [row(1000, 900, n, "cheap") for n in range(1, 11)] + [row(3000, 100, n, "dear") for n in range(1, 11)]
        s = build.summarise(past + [row(3000, 100, 0, "dear")])
        self.assertEqual(build.percent(s), 0)

    def test_typing_mistakes_are_ignored(self):
        rows = [row(2000, market=str(n)) for n in range(5)] + [row(200000, 500, market="typo")]
        self.assertEqual(len(build.drop_typos(rows)), 5)


class Files(unittest.TestCase):
    def rows(self, mandis, today):
        return [row(today if back == 0 else 2000, back=back, market=f"m{m}") for m in range(mandis) for back in range(11)]

    def test_spike_makes_the_headline_and_opens_first(self):
        potato = [row(1000, crop="potato", state="MH")]
        index, files, _ = build.build(self.rows(3, 2600) + potato, LAST, NAMES)
        self.assertEqual(files["onion"]["headline"], "Onion is up 30% in Karnataka.")
        self.assertEqual(index["open"], "onion")
        self.assertEqual(index["crops"][0]["spike"], {"code": "KA", "up": 30})
        self.assertEqual(files["potato"]["headline"], "Maharashtra sells the most potato.")

    def test_two_mandis_cannot_make_a_spike(self):
        index, files, _ = build.build(self.rows(2, 2600), LAST, NAMES)
        self.assertNotIn("spike", index["crops"][0])
        self.assertEqual(files["onion"]["headline"], "Karnataka sells the most onion.")

    def test_old_reports_are_left_out(self):
        rows = [row(2000, state="MH"), row(2000, back=build.RECENT)]
        _, files, _ = build.build(rows, LAST, NAMES)
        self.assertEqual(list(files["onion"]["states"]), ["MH"])


class Split(unittest.TestCase):
    def test_groups_mandis_by_district(self):
        a = {**row(2000, 30, market="a"), "district": "Hassan", "market": "Hassan APMC"}
        b = {**row(3000, 5, back=2, market="b"), "district": "Kolar", "market": "APMC Bangarpet"}
        _, _, mandis = build.build([a, b], LAST, NAMES)
        self.assertEqual(mandis["onion"]["KA"], {
            "Hassan": [["Hassan", 20.0, 30, None, None]],
            "Kolar": [["Bangarpet", 30.0, 5, None, "2026-12-29"]],
        })

    def test_shows_the_newest_price_and_the_usual_one(self):
        rows = [row(3000)] + [row(2000, back=n) for n in range(1, 8)]
        _, _, mandis = build.build(rows, LAST, NAMES)
        self.assertEqual(mandis["onion"]["KA"], {"Other": [["m1", 30.0, 10, 20.0, None]]})

    def test_leaves_out_mandis_that_stopped_reporting(self):
        rows = [row(2000), row(2000, back=build.RECENT, market="quiet")]
        _, _, mandis = build.build(rows, LAST, NAMES)
        self.assertEqual(len(mandis["onion"]["KA"]["Other"]), 1)

    def test_short_names(self):
        names = ["Hassan APMC", "APMC Hubballi", "Harur(Uzhavar Sandhai )", "Attingal Market"]
        self.assertEqual([build.short(n) for n in names], ["Hassan", "Hubballi", "Harur (Uzhavar Sandhai)", "Attingal Market"])


def seen(mandi, back, price, weight=1):
    return ("KA", mandi, back, math.log(price), weight)


class Trend(unittest.TestCase):
    def test_follows_the_price_and_ends_on_the_apps_price(self):
        rows = [seen(m, back, level * (20 + back)) for m, level in (("a", 1), ("b", 2)) for back in range(8)]
        self.assertEqual(trend.series(rows, 20, 0), [27, 26, 25, 24, 23, 22, 21, 20])

    def test_a_closed_cheap_mandi_does_not_move_the_price(self):
        rows = [seen("dear", back, 30) for back in range(10)] + [seen("cheap", back, 10, 9) for back in range(10) if back != 4]
        self.assertEqual(trend.series(rows, 12, 0), [12] * 10)

    def test_days_without_reports_are_empty(self):
        rows = [seen("a", back, 20) for back in range(2, 10) if back != 5]
        self.assertEqual(trend.series(rows, 20, 2), [20, 20, 20, 20, None, 20, 20, 20, None, None])

    def test_days_that_share_no_mandis_are_left_out(self):
        rows = [seen("new", back, 20) for back in range(6)] + [seen("old", back, 90) for back in range(20, 30)]
        self.assertEqual(trend.series(rows, 20, 0), [20] * 6)

    def test_too_little_history(self):
        self.assertIsNone(trend.series([seen("a", back, 20) for back in range(4)], 20, 0))


class Saving(unittest.TestCase):
    def test_an_empty_reply_never_removes_saved_prices(self):
        saved = {"district": "", "market_id": "1", "market": "A", "crop": "onion", "price": "2000", "tonnes": "5"}
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(history, "DAYS", Path(folder)):
            history.merge(LAST, {"KA": [saved], "MH": [saved]})
            history.merge(LAST, {"KA": [], "MH": [{**saved, "price": "2100"}]})
            self.assertEqual({r["state"]: r["price"] for r in history.read(LAST)}, {"KA": "2000", "MH": "2100"})


class Backfill(unittest.TestCase):
    def run_it(self, has_prices, days=50, since=date(2026, 12, 1)):
        """Runs on 1 January 2027 against a feed that has prices when has_prices(day) is true."""
        rows = [{"district": "", "market_id": "1", "market": "A", "crop": "onion", "price": "2000", "tonnes": "5"}]
        asked = []
        def fetch(state_id, day):
            asked.append(day)
            return (rows if has_prices(day) else []), set()
        now = mock.Mock(now=lambda tz: datetime(2027, 1, 1, tzinfo=tz))
        with mock.patch.object(feed, "fetch", fetch), mock.patch.object(backfill, "datetime", now), \
                mock.patch("sys.argv", ["backfill", "--since", str(since), "--days", str(days)]), mock.patch("builtins.print"):
            code = backfill.main()
        return code, sorted(set(asked)), sorted(p.stem for p in history.DAYS.glob("*.csv"))

    def test_carries_on_where_it_stopped(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(history, "DAYS", Path(folder)):
            code, asked, _ = self.run_it(lambda day: True, days=20)
            self.assertEqual((code, len(asked), asked[-1]), (0, 20, date(2026, 12, 31)))
            code, asked, saved = self.run_it(lambda day: True, days=20)
            self.assertEqual((code, len(asked), len(saved)), (backfill.FINISHED, 11, 31))

    def test_stops_where_the_feeds_history_starts(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(history, "DAYS", Path(folder)):
            code, asked, saved = self.run_it(lambda day: day >= date(2026, 12, 20))
            self.assertEqual((code, saved[0], len(saved)), (backfill.FINISHED, "2026-12-20", 12))
            self.assertEqual(asked[0], date(2026, 12, 13))


class Feed(unittest.TestCase):
    def fetch(self, *replies):
        with mock.patch.object(feed, "PAUSE", 0), mock.patch("urllib.request.urlopen", side_effect=[
            r if isinstance(r, Exception) else io.BytesIO(json.dumps(r).encode()) for r in replies]):
            return feed.fetch(16, LAST)

    def test_reads_a_real_reply(self):
        rows, skipped = self.fetch({"data": {"records": [record(), record(modal_price_wt=None)]}})
        self.assertEqual(rows, [{"district": "Bengaluru", "market_id": "99", "market": "Bengaluru APMC",
                                 "crop": "onion", "price": "2037.96", "tonnes": "2184.7"}])
        self.assertFalse(skipped)

    def test_no_data_is_not_an_error(self):
        self.assertEqual(self.fetch({"status": False, "message": "No data available.", "data": []}), ([], set()))

    def test_both_names_for_bhindi(self):
        names = ["Bhindi(Ladies Finger)", "Ladies Finger"]
        rows, _ = self.fetch({"data": {"records": [record(cmdt_name=n) for n in names]}})
        self.assertEqual([r["crop"] for r in rows], ["bhindi", "bhindi"])

    def test_other_units_are_not_mixed_in(self):
        rows, skipped = self.fetch({"data": {"records": [record(unit_name_price="Rs./Kg")]}})
        self.assertEqual(rows, [])
        self.assertEqual(len(skipped), 1)

    def test_stops_at_a_captcha(self):
        error = urllib.error.HTTPError("", 400, "", {}, io.BytesIO(b'{"code":"TOKEN_OR_CAPTCHA_REQUIRED"}'))
        with self.assertRaises(feed.FeedClosed):
            self.fetch(error)


if __name__ == "__main__":
    unittest.main()
