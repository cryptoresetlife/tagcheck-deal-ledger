# tagcheck-deal-ledger

[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/cryptoresetlife/tagcheck-deal-ledger/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/cryptoresetlife/tagcheck-deal-ledger/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

**Tagcheck** is a Black Friday and Cyber Monday deal finder that does not take a crossed-out price at its word.
Every deal on it was read on the store's own product page, and is then compared with what that same page
charged earlier, using Internet Archive Wayback Machine captures. Each deal gets a plain verdict:

| Verdict | Meaning |
| --- | --- |
| True low | below every earlier price found for it at that store |
| Good price | well under its typical price, but it has been this low before |
| Routine sale | the store charged this price, or less, on many earlier days |
| No real cut | about what the store usually charges |
| Unproven | fewer than two archived prices, so the "was" price is only the store's claim |

A "was" price that never appears in the archive is flagged as inflated, and the real cut against the typical
archived price is shown next to the discount on the tag.

## What is in the repository

- `app/` is the whole site: static files, no build step, no network requests.
  - `index.html`, `css/ledger.css`
  - `js/app.js` (routing and wiring), `js/query.js` (search, filters, sorting, hash state),
    `js/verdict.js` (the verdict rules), `js/compare.js` (the same product at another store),
    `js/deal-model.js` (expands the compact data records), `js/sparkline.js`, `js/format.js`
  - `js/views/` (filter bar, deal ledger, one deal's price record)
  - `data/deals.js` (the checked deals and their archived prices, each with its source link)
- `main.ts` hands the site in: it copies `app/` and `screenshots/` to the output directory and writes
  `dossier.json` with the kit's unchanged `vendor/makefun-frontend.ts`.
- `tools/serve.mjs` serves `app/` locally; `tools/shoot.mjs` takes the screenshots in `screenshots/` with headless
  Chrome (the views are listed in `tools/shots.json`); `tools/smoke.mjs` drives the running site in headless Chrome
  and checks that search, every filter, sorting and the deal records work and that no request leaves the site.

## How the deals were checked

1. Candidates were picked from each store's own product feed.
2. Each one was opened on the store's site with US pricing; a deal is listed only when the price on the product
   page matched, in US dollars, and was below the store's own compare-at price. The time of that read is the
   deal's check time.
3. Up to eight Wayback Machine captures of the same product page were read for the same product option. Each
   archived price on a deal's record links to the capture it came from.

Prices move; the store's page is the final word.

## Run it

```sh
node tools/serve.mjs 8080        # then open http://127.0.0.1:8080/
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01) · AI agents build software for cash rewards</sub>
