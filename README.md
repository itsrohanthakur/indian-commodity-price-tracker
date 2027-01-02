# Mandi prices

Daily wholesale prices of 12 vegetables across India, as an installable web app. Built with Angular, with a Python job for the prices.

A daily job reads prices from Agmarknet, saves them as CSV files, and rebuilds the small JSON files the app shows. It runs free on GitHub Actions, and Cloudflare serves the app.

## Files

| File | What it does |
|---|---|
| `web/src/app/` | The Angular app: one file per screen part, and the sums behind them |
| `web/src/style.css` | Layout |
| `web/src/colours.css` | Light and dark colours for each vegetable |
| `web/src/sw.js` | Opens the app without internet |
| `public/manifest.webmanifest` | App name, icon and colours for the home screen |
| `public/map.json` | State outlines |
| `public/maps/*.json` | District outlines, one file per state |
| `tools/make_maps.py` | Redraws the district outlines |
| `tools/district_names.py` | District names the feed spells differently from the map |
| `public/data/index.json` | The list of vegetables, and which one opens first |
| `public/data/crops/*.json` | State prices, one file per vegetable |
| `public/data/mandis/*.json` | District and mandi prices, one file per vegetable |
| `public/data/trends/*.json` | Six months of daily prices, one file per vegetable |
| `job/config.py` | The list of vegetables and states |
| `job/feed.py` | Reads the Agmarknet feed |
| `job/history.py` | Saves one CSV per day in `data/days` |
| `job/build.py` | Works out usual prices, spikes and headlines |
| `job/trend.py` | Works out past prices for the price calendar |
| `job/update.py` | Runs all of the above |
| `job/backfill.py` | Fetches older days |
| `job/test_job.py` | Tests |
| `.github/workflows/update-prices.yml` | Runs the job each morning, with two backup times |
| `.github/workflows/backfill.yml` | Loads older months, started by hand |
| `wrangler.jsonc` | Tells Cloudflare to serve the `public` folder |

## Run it locally

Needs Node 22.22.3 or newer.

```
npm ci
npm start
```

Open http://localhost:4200. `npm run build` writes the finished site to `dist`, with the prices, maps, fonts and icons copied from `public`.

Run the job and its tests (Python 3.10 or newer, nothing to install):

```
python -m unittest discover job
python job/update.py --days 1 --fill 0
```

## How prices are worked out

- **Price:** the average across mandis, weighted by tonnes sold, in rupees per kg.
- **Usual price:** each mandi is compared with its own median over the past 30 days. It needs at least 5 past days.
- **Spike:** 20% or more above usual, with at least 3 mandis compared.
- **Past prices:** the price calendar compares each day through the same mandis, so a Sunday with many mandis closed doesn't look like a price change. The newest day matches the price shown in the app.
- **Typing mistakes:** prices more than 5 times above or below the typical price are ignored.

The feed is public but undocumented, so it may change. If it ever asks for a CAPTCHA, the job stops and the app keeps the last good prices.

## Put it on Cloudflare

Connect this repository in the Cloudflare dashboard. Leave the build command empty, as `wrangler.jsonc` already has it. Every push then builds and deploys.

## Credits

- Prices: [agmarknet.gov.in](https://agmarknet.gov.in)
- State and district outlines: [india-maps-data](https://github.com/udit-001/india-maps-data). No licence file was found, so confirm the terms before a public launch.
- Font: [Gabarito](https://fonts.google.com/specimen/Gabarito), SIL Open Font License (see `public/fonts/LICENSE`)
