"""Reads one day of prices for one state from the public Agmarknet dashboard feed."""

import json
import os
import re
import time
import urllib.error
import urllib.request

from config import CROPS

URL = os.environ.get("FEED_URL", "https://api.agmarknet.gov.in/v1/dashboard-data/")
PAUSE = float(os.environ.get("FEED_PAUSE", "2"))  # seconds between requests, to be polite
PAGE_SIZE = 500


class FeedError(Exception):
    """This request failed, but others may work."""


class FeedClosed(Exception):
    """The feed now asks for a CAPTCHA, so the job must stop."""


def plain(name):
    return re.sub(r"[^a-z0-9]", "", name.lower())


FEED_IDS = [feed_id for _, _, _, names in CROPS for feed_id in names.values()]
CROP_OF = {plain(name): crop for crop, _, _, names in CROPS for name in names}


def _post(body):
    request = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "mandi-prices/1.0 (daily price map)",
    })
    for attempt in (1, 2, 3):
        try:
            with urllib.request.urlopen(request, timeout=60) as reply:
                return json.load(reply)
        except urllib.error.HTTPError as error:
            text = error.read().decode("utf-8", "replace")[:300]
            if "CAPTCHA" in text.upper():
                raise FeedClosed("The feed now asks for a CAPTCHA.") from error
            problem = f"HTTP {error.code}: {text}"
            if error.code not in (429, 500, 502, 503, 504):
                raise FeedError(problem) from error
        except (OSError, ValueError) as error:
            problem = f"{type(error).__name__}: {error}"
        finally:
            time.sleep(PAUSE)
        if attempt < 3:
            time.sleep(PAUSE * 5 * attempt)
    raise FeedError(problem)


def _number(value):
    try:
        return float(str(value).replace(",", ""))
    except ValueError:
        return 0.0


def fetch(state_id, day):
    """Returns (rows, names of anything we could not use)."""
    records, page = [], 1
    while True:
        reply = _post({
            "dashboard": "market_details_sp", "date": str(day), "state": [state_id],
            "commodity": FEED_IDS, "format": "json", "limit": PAGE_SIZE, "page": page,
        })
        if not isinstance(reply, dict):
            raise FeedError("The reply was not in the expected shape.")
        data = reply.get("data")
        if not data and "no data" in str(reply.get("message", "")).lower():
            break
        batch = data.get("records") if isinstance(data, dict) else None
        if not isinstance(batch, list):
            raise FeedError(f"Unexpected reply: {json.dumps(reply)[:200]}")
        if page > 1 and batch and batch[0] in records:
            break  # the feed ignored the page number and sent the same rows again
        records += batch
        if len(batch) < PAGE_SIZE or page == 20:
            break
        page += 1

    rows, skipped = [], set()
    for r in records:
        price, tonnes = _number(r.get("modal_price_wt")), _number(r.get("arrival_qty"))
        if price <= 0:
            continue  # the mandi did not report
        crop = CROP_OF.get(plain(str(r.get("cmdt_name", ""))))
        if not crop:
            skipped.add(f"vegetable {r.get('cmdt_name')!r}")
        elif r.get("unit_name_price") != "Rs./Quintal" or r.get("unit_name_arrival") != "Metric Tonnes":
            skipped.add(f"units {r.get('unit_name_price')!r}, {r.get('unit_name_arrival')!r}")
        else:
            rows.append({
                "district": str(r.get("district_name") or "").strip(),
                "market_id": str(r.get("mkt_id") or r.get("mkt_name")),
                "market": str(r.get("mkt_name") or "").strip(),
                "crop": crop, "price": f"{price:g}", "tonnes": f"{max(tonnes, 0):g}",
            })
    return rows, skipped
