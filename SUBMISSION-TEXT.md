# Unlock Sentinel — Submission text (paste-ready for Superteam Earn)

Listing: https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/
Track: **AI Agents** (one project, one track). Deadline: 15 Dec 2026 23:59 UTC
(16 Dec 06:59 WIB). Target submit: 14 Dec 2026. Account: @ArrasyaJR.

## Project name

Unlock Sentinel

## One-line description (tagline)

Autonomous daily agent watching unlock & treasury sell-pressure windows for
established Solana tokens.

## Live demo

https://jr11ikhsan.github.io/unlock-sentinel/

## Public repo

https://github.com/jr11ikhsan/unlock-sentinel

## Demo video (≤3 min)

**⚠️ PENDING — upload first:** the video file is ready in the repo at
`video/unlock-sentinel-demo.mp4` (2:35, 1280×720, 19.4 MB; narration script
in `video/NARRATION.md`). Upload it to YouTube (channel Ichan Jr
@IchanJr-o4x, Public or Unlisted) and paste the link here.
Do NOT submit with a placeholder link.

## Long description

Holders and DAOs never know when sell pressure is coming. Unlock cliffs,
treasury-wallet moves, and large-holder concentration live in three different
places and are never read together. Unlock Sentinel is an autonomous daily
agent that reads them together: every morning (08:00 WIB, GitHub Actions) it
scans 12 established Solana tokens — SOL, JUP, PYTH, RAY, KMNO, JTO, ORCA,
DRIFT, MNDE, HNT, BONK, WIF — and computes a 7/30-day sell-pressure window
from three measured signals: locked-supply %, the realized unlock pace
(day-over-day change in circulating supply, tracked by the agent itself), and
top-10 holder concentration + movement.

Latest scan (6 Dec 2026): 2 HIGH — Jupiter (66.8% of max supply still locked,
$1.29B, top-10 holders 64.7%) and Raydium (51.4% locked, $308.7M, top-10
83.0%) — 9 ELEVATED, 1 WATCH. The agent cross-checks every token against
Solana RPC directly: 10 of 11 supplies match; Jito does not (CoinGecko
1,000,000,000 vs on-chain 985,840,286, −1.42%), so the Sentinel prints
CONFLICT and shows both numbers instead of picking a winner. When the public
RPC rate-limits it (HTTP 429), it says so instead of pretending.

Every alert goes into a decision log with outcome dates (+7d / +30d); the
agent then checks what the price actually did, so anyone can verify whether
the warning was right. First outcomes are due 12 Dec 2026 (+7d) and 4 Jan
2027 (+30d). For context, the watchlist fell 28–58% in the 30 days before the
first scan (SOL −41.4%, JTO −58.3%, DRIFT −50.5%).

Honest limit, stated in the README and the demo: CoinGecko's REST API
exposes no per-date vesting/unlock calendar (verified 6 Dec 2026 —
`/coins/{id}/tokenomics` and `/coins/{id}/unlocks` both 404), so the Sentinel
does not claim one. A HIGH alert is a warning to watch, not a price
prediction.

Judges can run it in ~5 minutes: clone, add a CoinGecko key, `npm run daily`.
Zero dependencies (Node 18+), read-only — it never sends a transaction.

## How CoinGecko API is used

CoinGecko data is the core of the product — without it there is no scan.
Pro API (`pro-api.coingecko.com/api/v3`, Analyst plan): `GET /coins/markets`
(price, market cap, circulating/total/max supply → locked supply, 7d/30d
change, one batched call for all 12 tokens); `GET
/onchain/networks/solana/tokens/{mint}/top_holders` (top-10 concentration,
balances, USD values); `GET /coins/{id}/market_chart?days=31` (outcome
tracking); `GET /coins/{id}` (build-time id + mint verification). Every number
in `data/scan-*.json` carries its source endpoint + `fetchedAt`.

## How Solana is used

Solana is the independent second source that keeps CoinGecko honest: public
mainnet-beta RPC `getTokenSupply` (on-chain total vs CoinGecko total →
match/CONFLICT) and `getTokenLargestAccounts` (on-chain largest holders vs
CoinGecko top holders). No transactions are ever sent; the agent is read-only.

## Attribution (as in README + demo)

Data: CoinGecko API. Prices, supply, holder, and chart data © CoinGecko.
Independent hackathon entry; not affiliated with CoinGecko, Superteam, or any
token project listed. Not financial advice.

## Pre-submit checklist

- [x] Demo video recorded (2:35, ≤3 min) — file in repo
- [ ] Video uploaded to YouTube (Ichan Jr) — link pasted above
- [x] Pages site verified live (HTTP 200, 2026-12-06 scan)
- [x] Repo public, README has setup + `.env.example` (no real key),
      "How CoinGecko API is used", "How Solana is used", 2 charts
- [x] No API key committed or printed anywhere
- [ ] (Browser) Listing loads, Apply/Submit button present, track = AI
      Agents, form fields confirmed — see SUBMIT.md
- [ ] (Optional) 2 PNG screenshots of the live site in the README
      (SVG charts already embedded)
