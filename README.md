# 🔓 Unlock Sentinel

**Autonomous daily agent watching unlock & treasury sell-pressure windows for established Solana tokens.**

Holders and DAOs never know when sell pressure is coming — unlock/vesting cliffs, treasury-wallet moves, and large-holder concentration live in three different places and are never read together. Unlock Sentinel scans 12 established Solana tokens every day, reads locked supply from CoinGecko, reads top-holder concentration from CoinGecko onchain data, cross-checks supply against Solana RPC directly, and computes a **7/30-day sell-pressure window** — how much supply is still locked, who holds it, and whether those wallets have started moving. Every alert is logged with a verifiable outcome date, and the agent checks 7 and 30 days later what actually happened to the price.

Built for the **CoinGecko API × Superteam Long Tail hackathon** (AI Agents track). Built 6 December 2026, during the hackathon window.

- **Live demo (static snapshot, always up even if the server dies):** https://jr11ikhsan.github.io/unlock-sentinel/
- **Daily brief:** [`briefs/`](briefs/) · **Raw scan data:** [`data/`](data/) · **Decision log:** [`data/decision-log.jsonl`](data/decision-log.jsonl)

> This is **not** a reskin of the CoinGecko Builder Kit, not a new-pool scout, and not a PASS/FAIL verdict machine. It watches established tokens and the *future* calendar — the opposite end of the market from new-pool risk tools.

## What the agent does, on its own

1. **Daily scan** (`npm run daily`, also on a GitHub Actions schedule, 08:00 WIB): fetches the 12-token watchlist from CoinGecko, top-10 holders per token from CoinGecko onchain data, and cross-checks token supply + largest accounts against Solana RPC.
2. **Pressure-window math** (deterministic, documented in [`src/config.js`](src/config.js)): locked-supply %, realized unlock pace (day-over-day change in circulating supply, measured by the agent itself), top-10 concentration, and holder movement vs the previous scan → alert level **WATCH / ELEVATED / HIGH**.
3. **Daily brief** ([`briefs/brief-2026-12-05.md`](briefs/brief-2026-12-05.md)) with a table of every token and its window.
4. **Decision log** ([`data/decision-log.jsonl`](data/decision-log.jsonl)): one line per token per scan, with outcome dates +7d/+30d.
5. **Outcome check** (`npm run outcome`): once a window passes, the agent fetches the realized price change and writes it back — the agent measures whether its own warnings were right. No causal claim, just the record.
6. **Static site** ([`docs/`](docs/)): regenerated every scan; GitHub Pages serves it as the always-on demo.

## Latest scan (2026-12-05 UTC — first scan)

| Token | Level | Locked % of max | Locked value | Top-10 hold | RPC cross-check |
|---|---|---|---|---|---|
| JUP | 🔴 HIGH | 66.8% | $1,225,294,494 | 64.7% | match |
| RAY | 🔴 HIGH | 51.4% | $298,433,219 | 83.0% | match |
| PYTH | 🟡 ELEVATED | 21.3% | $82,062,438 | 45.7% | match |
| KMNO | 🟡 ELEVATED | 38.5% | $74,397,084 | 52.4% | match |
| JTO | 🟡 ELEVATED | 44.8% | $68,405,537 | 49.5% | **CONFLICT** |
| ORCA | 🟡 ELEVATED | 39.2% | $40,063,701 | 62.3% | match |
| DRIFT | 🟡 ELEVATED | 26.6% | $1,721,505 | 53.6% | match |
| MNDE | 🟡 ELEVATED | 45.4% | $7,282,925 | 71.9% | match |
| BONK | 🟡 ELEVATED | 0.0% | $1,734 | 40.8% | match |
| WIF | 🟡 ELEVATED | 0.0% | $0 | 45.2% | match |
| SOL | ⚪ WATCH | 7.2% | $2,559,982,617 | n/a (native) | n/a |
| HNT | ⚪ WATCH | 7.5% | $2,952,409 | 28.3% | match |

2 HIGH, 8 ELEVATED, 2 WATCH. Unlock pace is "unknown" on day 1 by design — it is measured from day-over-day circulating-supply deltas, never assumed.

![Locked supply](docs/charts/locked-supply.svg)
![Top-10 concentration](docs/charts/top10-concentration.svg)

**Outcome baseline** (realized price change over windows ending 2026-12-05, CoinGecko `market_chart`): the whole watchlist fell 28–58% in 30 days (SOL −41.4%, JTO −58.3%, DRIFT −50.5%). Full numbers in [`data/baseline-2026-12-05.json`](data/baseline-2026-12-05.json). The first alerts' own outcomes are due 2026-12-12 (+7d) and 2027-01-04 (+30d).

**The JTO conflict is the point.** CoinGecko reports JTO total supply as 1,000,000,000; Solana RPC `getTokenSupply` reports 985,840,285.84 (−1.42%). The Sentinel shows both numbers and marks the token CONFLICT instead of silently scoring it — the same rule that caught a wrong-token ID during build (see below).

## How CoinGecko API is used

CoinGecko data is the core of the product — without it there is no scan. All calls use the Pro API (`https://pro-api.coingecko.com/api/v3`, Analyst plan):

| Endpoint | What it drives |
|---|---|
| `GET /coins/markets?ids=…&price_change_percentage=7d,30d` | Price, market cap, **circulating / total / max supply** (→ locked supply), 7d/30d price change — one batched call for all 12 tokens |
| `GET /onchain/networks/solana/tokens/{mint}/top_holders` | Top-10 holder concentration, balances, USD values (→ who holds the locked supply, are they moving) |
| `GET /coins/{id}/market_chart?days=31` | Outcome tracking: realized price change over the 7d/30d windows after each alert |
| `GET /coins/{id}` (build-time) | Verified every watchlist id + Solana mint against `detail_platforms` |

Every number in `data/scan-*.json` carries its source endpoint + `fetched_at`. The key is read from the environment / local `.env` and is **never committed, printed, or logged** (see `.env.example`).

## How Solana is used

Solana is not decoration — it is the independent second source that keeps CoinGecko honest:

| RPC method (public mainnet-beta) | What it verifies |
|---|---|
| `getTokenSupply` | On-chain total supply vs CoinGecko `total_supply` → **match / CONFLICT** (JTO: CONFLICT, −1.42%, shown in the brief) |
| `getTokenLargestAccounts` | On-chain largest holders vs CoinGecko top holders (top-1 % comparison) |

The public RPC rate-limits aggressively (`HTTP 429` on `getTokenLargestAccounts` for all 11 mints on the first scan, even with retries). The agent retries with exponential backoff, then degrades honestly: the cross-check is recorded as `rpc 429/unavailable` and the scan continues on CoinGecko onchain data alone — never a silent single source, never a fabricated number. No transactions are ever sent; the agent is read-only.

## Honest limits (read this before judging)

- **CoinGecko's REST API exposes no per-date vesting/unlock calendar.** Verified firsthand 2026-12-06: `/coins/{id}` has no unlock/vesting/cliff/schedule fields, and `/coins/{id}/tokenomics` and `/coins/{id}/unlocks` both return **404**. The Sentinel therefore does **not** claim a vesting calendar. Its 7/30-day window is built from three *measured* signals: locked-supply %, the realized unlock pace (tracked day over day by the agent), and top-10 holder concentration + movement. Any schedule shown by the web UI is not available to the API and is not invented here — inventing it would be fabrication.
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

Requirements: Node.js 18+ (uses native `fetch`). No dependencies to install — `npm run daily` works with zero `npm install`. Outputs:

- `data/scan-YYYY-MM-DD.json` — full scan, every number sourced
- `data/state.json` — history for pace + movement measurement
- `data/decision-log.jsonl` — alerts + outcome dates
- `briefs/brief-YYYY-MM-DD.md` — human daily brief
- `docs/index.html` + `docs/charts/*.svg` — static demo site

For the scheduled daily run, add `COINGECKO_PRO_API_KEY` as a GitHub repo secret; `.github/workflows/daily.yml` runs at 08:00 WIB and commits the results. Without a key the scan fails loudly — it never falls back to invented data.

## Watchlist

12 established Solana tokens (not new pools). Ids + mints verified 2026-12-06 against CoinGecko `detail_platforms`: SOL (native, supply-only), JUP, PYTH, RAY, KMNO, JTO, ORCA, DRIFT, MNDE, HNT, BONK, WIF. See [`src/config.js`](src/config.js).

## Attribution

Data: CoinGecko API. Prices, supply, holder, and chart data © CoinGecko. This project is an independent hackathon entry and is not affiliated with CoinGecko, Superteam, or any token project listed. Not financial advice.

## License

MIT.
