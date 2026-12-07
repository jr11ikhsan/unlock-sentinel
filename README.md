# 🔓 Unlock Sentinel

**For Solana holders and treasuries: a daily agent that flags which of 12 large Solana tokens faces unlock/treasury sell pressure in the next 30 days — with every number linked to its source.**

Holders and DAOs never know when sell pressure is coming — unlock/vesting cliffs, treasury-wallet moves, and large-holder concentration live in three different places and are never read together. Unlock Sentinel scans 12 established Solana tokens every day, reads locked supply from CoinGecko, reads top-holder concentration from CoinGecko onchain data, cross-checks supply against Solana RPC directly, and computes a **7/30-day sell-pressure window** — how much supply is still locked, who holds it, and whether those wallets have started moving. Every alert is logged with a verifiable outcome date, and the agent checks 7 and 30 days later what actually happened to the price. And it **decides**: HIGH → TRIM / HEDGE, ELEVATED → HOLD + WATCH, WATCH → HOLD — a starting point for the holder, not a dashboard that only reports.

Built for the **CoinGecko API × Superteam Long Tail hackathon** (AI Agents track). **All code built 5–7 December 2026, inside the hackathon window (1–15 Dec)** — see git history; no pre-existing project was entered.

- **Live demo (static snapshot, always up even if the server dies):** https://jr11ikhsan.github.io/unlock-sentinel/
- **Daily brief:** [`briefs/`](briefs/) · **Raw scan data:** [`data/`](data/) · **Decision log:** [`data/decision-log.jsonl`](data/decision-log.jsonl)

> This is **not** a reskin of the CoinGecko Builder Kit, not a new-pool scout, and not a PASS/FAIL verdict machine. It watches established tokens and the *future* pressure window (measured, not a calendar) — the opposite end of the market from new-pool risk tools.

## What works today (demo-able claims only)

- Daily autonomous scan (GitHub Actions, 08:00 WIB) of 12 tokens — ran 5, 6 and 7 Dec 2026, all successful.
- Alert levels + decisions for every token, every day, with reasons.
- CoinGecko↔Solana RPC cross-check on every token, every scan (match / CONFLICT / 429-tolerant).
- Decision log with outcome dates; outcome check runs automatically once a window passes.
- Static demo site regenerated after every scan; 2:35 demo video ([YouTube](https://youtu.be/KNpQ-5cMnVc)).

## Beyond the Builder Kit

The Kit's reference recipes are a 24/7 market agent (news + movers linked to a wallet) and a trading screener with a decision log. Unlock Sentinel adds three things neither recipe has: a **fixed 12-token Solana universe** watched every day (not news-driven), the **CoinGecko↔Solana RPC cross-check** that catches the two sources disagreeing (JTO, live), and an **outcome-tracked decision log** — every alert is scored 7 and 30 days later against realized price, so the agent's warnings are checkable, not just printable.

## What the agent does, on its own

1. **Daily scan** (`npm run daily`, also on a GitHub Actions schedule, 08:00 WIB): fetches the 12-token watchlist from CoinGecko, top-10 holders per token from CoinGecko onchain data, and cross-checks token supply + largest accounts against Solana RPC.
2. **Pressure-window math** (deterministic, documented in [`src/config.js`](src/config.js)): locked-supply %, realized unlock pace (day-over-day change in circulating supply, measured by the agent itself), top-10 concentration, and holder movement vs the previous scan → alert level **WATCH / ELEVATED / HIGH**.
3. **Daily brief** ([`briefs/brief-2026-12-05.md`](briefs/brief-2026-12-05.md)) with a table of every token and its window.
4. **Decision log** ([`data/decision-log.jsonl`](data/decision-log.jsonl)): one line per token per scan, with outcome dates +7d/+30d.
5. **Outcome check** (`npm run outcome`): once a window passes, the agent fetches the realized price change and writes it back — the agent measures whether its own warnings were right. No causal claim, just the record.
6. **Static site** ([`docs/`](docs/)): regenerated every scan; GitHub Pages serves it as the always-on demo.

## Latest scan (7 Dec 2026)

**2 HIGH, 9 ELEVATED, 1 WATCH** (scan 2026-12-07T02:09:31Z). Changes vs 6 Dec: SOL flipped WATCH → ELEVATED on a measured 3.53% pace; KMNO pace 3.67%; JTO pace 2.01%; HNT pace −0.55% (circulating supply shrank). See the full trace on the [demo site](https://jr11ikhsan.github.io/unlock-sentinel/).

| Token | Alert | Decision | Locked % of max | Locked value | Top-10 hold | Proj. pace 30d* | RPC cross-check |
|---|---|---|---|---|---|---|---|
| JUP | HIGH (+ moving holders) | **TRIM / HEDGE** | 66.8% | $1,417,389,352 | 64.7% | 0.00% | match |
| RAY | HIGH (+ moving holders) | **TRIM / HEDGE** | 51.4% | $350,594,899 | 82.8% | 0.00% | match |
| PYTH | ELEVATED | HOLD + WATCH | 21.3% | $89,788,624 | 45.7% | 0.00% | match |
| KMNO | ELEVATED | HOLD + WATCH | 38.4% | $73,525,536 | 52.4% | 3.67% | match |
| JTO | ELEVATED | HOLD + WATCH | 44.8% | $71,671,212 | 49.5% | 2.01% | **CONFLICT** |
| ORCA | ELEVATED | HOLD + WATCH | 39.2% | $42,846,991 | 62.2% | 0.00% | match |
| DRIFT | ELEVATED | HOLD + WATCH | 26.6% | $1,940,095 | 54.5% | 0.00% | match |
| MNDE | ELEVATED | HOLD + WATCH | 45.4% | $7,810,625 | 72.0% | 0.00% | match |
| BONK | ELEVATED | HOLD + WATCH | 0.0% | $1,939 | 40.8% | 0.00% | match |
| WIF | ELEVATED | HOLD + WATCH | 0.0% | $0 | 44.8% | 0.00% | match |
| SOL | ELEVATED | HOLD + WATCH | 7.1% | $2,761,738,513 | n/a | 3.53% | n/a |
| HNT | WATCH | HOLD | 7.5% | $3,226,018 | 28.1% | −0.55% | match |

\* **Proj. unlock pace 30d (INFERRED)** = projection from the measured day-over-day change in CoinGecko circulating supply (pace × 30 days), **not a vesting date**. CoinGecko has no unlock/vesting endpoint. A 1-day pace is noisy — the projection swings until several days of pace are measured. See [Limitations](#limitations).

### Decisions this week — what the numbers mean

The Sentinel frames its output as decisions, not a feed:

| Token | Decision | Why | 30d risk (INFERRED) | What would invalidate the flag |
|---|---|---|---|---|
| JUP | **TRIM / HEDGE** | HIGH: 66.8% locked ($1.42B), top-10 64.7%, top-1 24.78%, 1 holder moving | 0.00% of circ ≈ **$0** (no measured pace) | locked % drops below 25% |
| RAY | **TRIM / HEDGE** | HIGH: 51.4% locked ($350.6M), top-10 82.8%, 1 holder moving | 0.00% of circ ≈ **$0** | locked % drops below 25% |
| SOL | **HOLD + WATCH** | ELEVATED: pace 3.53%/30d ≈ **$1.28B**; price 7d −14.61%, 30d −32.38% | 3.53% of circ ≈ **$1,284,195,231** | measured pace falls back to 0 |
| KMNO | **HOLD + WATCH** | ELEVATED: pace 3.67%/30d ≈ **$4.32M**; price 7d −16.68%, 30d −44.69% | 3.67% of circ ≈ **$4,324,154** | measured pace falls back to 0 |
| JTO | **HOLD + WATCH** | ELEVATED: pace 2.01%/30d ≈ **$1.78M**; price 7d −29.15%, 30d −54.15%; RPC CONFLICT | 2.01% of circ ≈ **$1,777,238** | CoinGecko and RPC totals agree again |
| HNT | **HOLD** | WATCH: no threshold crossed; pace −0.55% (supply shrank) | −0.55% of circ ≈ **−$219,842** | any threshold crossed |

Decision rule: HIGH → TRIM / HEDGE (review before adding; do not chase into the window); ELEVATED → HOLD + WATCH (hold; trim if the measured pace keeps rising); WATCH → HOLD. Prices are 7 Dec context, not predictions. **Not financial advice.**

## Screenshots

Rendered from the live site's real files (scan 2026-12-07) — same table, same numbers; the images are not a live screen capture (headless capture is blocked in this build VM), and the numbers are checkable in [`data/scan-2026-12-07.json`](data/scan-2026-12-07.json) and on the demo site. Render script: [`docs/screenshots/render-screenshots.py`](docs/screenshots/render-screenshots.py).

![Unlock Sentinel — sell-pressure windows, 2026-12-07](docs/screenshots/scan-table-2026-12-07.png)

![CoinGecko vs Solana RPC cross-check — JTO CONFLICT, JUP match, 2026-12-07](docs/screenshots/cross-check-jto-2026-12-07.png)

## Run history — the agent runs on its own

| Date | Scan | Actions run | Result |
|---|---|---|---|
| 2026-12-05 | first scan | dispatch | 2 HIGH, 8 ELEVATED, 2 WATCH |
| 2026-12-06 | second scan | [47610746123](https://github.com/jr11ikhsan/unlock-sentinel/actions/runs/47610746123) | 2 HIGH, 9 ELEVATED, 1 WATCH |
| 2026-12-07 | third scan | [47733643544](https://github.com/jr11ikhsan/unlock-sentinel/actions/runs/47733643544) (schedule, 1m34s) | 2 HIGH, 9 ELEVATED, 1 WATCH |

Next scheduled run: **2026-12-08 08:00 WIB** (GitHub Actions cron `0 1 * * *`, workflow [daily.yml](.github/workflows/daily.yml)). Decision log: 36 entries (3 days × 12 tokens), all outcomes still pending — first +7d outcomes mature 2026-12-12, first +30d outcomes mature 2027-01-04.

## Demo video

[![Unlock Sentinel demo](https://img.youtube.com/vi/KNpQ-5cMnVc/maxresdefault.jpg)](https://youtu.be/KNpQ-5cMnVc)

**Video:** https://youtu.be/KNpQ-5cMnVc (2:35, Unlisted). Slides rendered from the live site's real files — same numbers as the demo page; not a screen recording. The video walks through the one-liner, one happy path on real data (the JUP trace), the technical highlight (CoinGecko→RPC cross-check), and what works today.

## Outcome baseline — BACKTESTED (what the last 30 days actually did)

Realized price change over windows **ending 2026-12-05** (CoinGecko `/coins/{id}/market_chart`, computed by `npm run backfill`). **Backtest, not a live forward result.** This is the record a warning issued 30/7 days ago would have faced — the Sentinel checks its own alerts against reality the same way, 7 and 30 days after each alert.

| Token | 30d realized | 7d realized |
|---|---|---|
| SOL | −41.42% | −21.84% |
| JUP | −29.74% | −26.49% |
| PYTH | −42.30% | −20.65% |
| RAY | −39.47% | −19.66% |
| KMNO | −47.57% | −19.33% |
| JTO | −58.31% | −36.71% |
| ORCA | −28.75% | −18.71% |
| DRIFT | −50.49% | −28.72% |
| MNDE | −31.70% | −15.96% |
| HNT | −47.70% | −23.45% |
| BONK | −44.12% | −22.34% |
| WIF | −34.15% | −21.76% |

The first alerts' own outcomes are due **2026-12-12 (+7d)** and **2027-01-04 (+30d)** — until then, "pending — matures [date]" is the honest answer. Decision log: 36 entries (3 days × 12 tokens), all outcomes null/pending.

**The JTO conflict is the point.** CoinGecko reports JTO total supply as 1,000,000,000; Solana RPC `getTokenSupply` reports 985,840,285 (−1.42%) on the 7 Dec scan. The Sentinel shows both numbers and marks the token CONFLICT instead of silently scoring it — the same rule that caught a wrong-token ID during build (see below).

## How CoinGecko API is used

CoinGecko data is the core of the product — without it there is no scan. All calls use the Pro API (`https://pro-api.coingecko.com/api/v3`, Analyst plan):

| Endpoint | What it drives |
|---|---|
| `GET /coins/markets?ids=…&price_change_percentage=7d,30d` | Price, market cap, **circulating / total / max supply** (→ locked supply), 7d/30d price change — one batched call for all 12 tokens |
| `GET /onchain/networks/solana/tokens/{mint}/top_holders` | Top-10 holder concentration, balances, USD values (→ who holds the locked supply, are they moving) |
| `GET /coins/{id}/market_chart?days=31` | Outcome tracking: realized price change over the 7d/30d windows after each alert |
| `GET /coins/{id}` (build-time) | Verified every watchlist id + Solana mint against `detail_platforms` |

Every number in `data/scan-*.json` carries its source endpoint + `fetched_at`. The key is read from the environment / local `.env` and is **never committed, printed, or logged** (see `.env.example`).

> **No unlock endpoint exists.** Verified 2026-12-07 against CoinGecko's own endpoint overview (https://docs.coingecko.com/reference/endpoint-overview, updated 2026-12-01): there is no unlock/vesting/cliff/schedule endpoint at any tier. The closest endpoints are `/coins/{id}/supply_breakdown` (locked/unlocked split, not dated) and `/coins/{id}/circulating_supply_chart` / `/coins/{id}/total_supply_chart` (history, not a calendar). That is why the Sentinel measures pace from day-over-day circulating-supply deltas instead of claiming a vesting calendar.

## How Solana is used

Solana is not decoration — it is the independent second source that keeps CoinGecko honest:

| RPC method (public mainnet-beta) | What it verifies |
|---|---|
| `getTokenSupply` | On-chain total supply vs CoinGecko `total_supply` → **match / CONFLICT** (JTO: CONFLICT, −1.42%, shown in the brief) |
| `getTokenLargestAccounts` | On-chain largest holders vs CoinGecko top holders (top-1 % comparison) |

The public RPC rate-limits aggressively (`HTTP 429` on `getTokenLargestAccounts` for all 11 mints on the first scan, even with retries). The agent retries with exponential backoff, then degrades honestly: the cross-check is recorded as `rpc 429/unavailable` and the scan continues on CoinGecko onchain data alone — never a silent single source, never a fabricated number. No transactions are ever sent; the agent is read-only.

**Why Solana:** all 12 tokens are SPL tokens, so supply and largest holders are verifiable on-chain via Solana RPC in seconds — no exchange API needed.

## Limitations (read this before judging)

- **CoinGecko's REST API exposes no per-date vesting/unlock calendar.** Verified firsthand 2026-12-06: `/coins/{id}` has no unlock/vesting/cliff/schedule fields, and `/coins/{id}/tokenomics` and `/coins/{id}/unlocks` both return **404**; confirmed again 2026-12-07 against the official endpoint overview. The Sentinel therefore does **not** claim a vesting calendar. Its 7/30-day window is built from three *measured* signals: locked-supply %, the realized unlock pace (tracked day over day by the agent), and top-10 holder concentration + movement. Any schedule shown by the web UI is not available to the API and is not invented here — inventing it would be fabrication.
- **Alert levels, scores and decisions are computed by Unlock Sentinel — they are not CoinGecko fields.** CoinGecko supplies prices, supply, holder and chart data; the thresholds, the INFERRED projection and the TRIM/HOLD decisions are the team's own.
- **The 12-token universe is a scope choice, not the whole market.** Established Solana tokens only; new pools are out of scope by design.
- **A 1-day measured pace is noisy.** The 30d projection is pace × 30 from as little as one day of history; it stabilises as more scans accumulate.
- **Backtested outcomes do not predict future moves.** The baseline shows what past windows did; live outcomes are pending until their dates.
- **A HIGH alert is a warning, not a price prediction.** The decision log exists precisely so anyone can check, 30 days later, whether the warning was right.
- **"Unknown" stays unknown.** Day-1 pace is unknown; native SOL has no mint so holder data is n/a; a 429'd RPC is reported, not hidden.
- **Wrong-token trap, caught live:** CoinGecko id `jupiter` is *not* Jupiter (Solana) — it is "Jupiter Project" (ETH/BSC, rank 5112, $0.00011). The real id is `jupiter-exchange-solana` (rank 81, $0.1844 on 2026-12-06). The watchlist uses the verified id; `src/config.js` documents the trap.

## Run it (judges: ~5 minutes)

```bash
git clone https://github.com/jr11ikhsan/unlock-sentinel.git
cd unlock-sentinel
cp .env.example .env   # put your CoinGecko Pro API key in COINGECKO_PRO_API_KEY
npm run daily          # scan + outcome check + render static site
```

Requirements: Node.js 18+ (uses native `fetch`). No dependencies to install — `npm run daily` works with zero `npm install`. Expected output of a successful scan (real lines from the 7 Dec Actions run 47733643544):

```
Scan done: 12 tokens, 2 HIGH, 9 ELEVATED. Files: data/scan-2026-12-07.json, briefs/brief-2026-12-07.md
Outcome check: no due windows yet (first outcomes due 7d after first scan).
Rendered docs/index.html + 2 charts from scan-2026-12-07.json
```

Outputs:

- `data/scan-YYYY-MM-DD.json` — full scan, every number sourced
- `data/state.json` — history for pace + movement measurement
- `data/decision-log.jsonl` — alerts + outcome dates
- `briefs/brief-YYYY-MM-DD.md` — human daily brief
- `docs/index.html` + `docs/charts/*.svg` — static demo site

**No API key?** `npm run demo` rebuilds the site from the checked-in scan data — no key, no network — so a judge can see the full demo without any credential. A live scan needs the key.

For the scheduled daily run, add `COINGECKO_PRO_API_KEY` as a GitHub repo secret; `.github/workflows/daily.yml` runs at 08:00 WIB and commits the results. Without a key the scan fails loudly — it never falls back to invented data.

**Secret sweep (checked 2026-12-07):** `.env.example` is a placeholder only; `.env` is gitignored and never committed; `git log --all -p` contains no key material (only the header name `x-cg-pro-api-key` in code, no value); the key is read from the environment or `${{ secrets.COINGECKO_PRO_API_KEY }}` and is never printed, logged, or baked into the video or screenshots.

## Watchlist

12 established Solana tokens (not new pools). Ids + mints verified 2026-12-06 against CoinGecko `detail_platforms`: SOL (native, supply-only), JUP, PYTH, RAY, KMNO, JTO, ORCA, DRIFT, MNDE, HNT, BONK, WIF. See [`src/config.js`](src/config.js).

## Attribution

**[Powered by CoinGecko](https://www.coingecko.com)** — prices, supply, holder, and chart data © CoinGecko. Alert levels, scores and decisions are computed by Unlock Sentinel, not CoinGecko fields. This project is an independent hackathon entry and is not affiliated with, sponsored by, or endorsed by CoinGecko, Superteam, or any token project listed. Not financial advice.

## License

MIT.
