# Unlock Sentinel — Demo Video Narration (2:35, 6 scenes)

File: `video/unlock-sentinel-demo.mp4` — 1280×720, 30 fps, H.264 + AAC, 19.4 MB.
All numbers are from the real scan `data/scan-2026-12-06.json` (04:58:14 UTC) and
`briefs/brief-2026-12-06.md`. No figure is invented.

## How it was made

Live screen capture was blocked in this build environment (headless Chrome
cannot reach the network here), so the video shows the demo site's real
content rendered as slides from the actual files (`docs/index.html`,
`briefs/brief-2026-12-06.md`, `data/scan-2026-12-06.json`,
`data/decision-log.jsonl`): the same table, the same numbers, the same
wording as the live demo at https://jr11ikhsan.github.io/unlock-sentinel/.
Narration is TTS (English, single voice). Slides carry a slow zoom so the
video is not static. If a real screen recording is preferred, re-record
against the live site with this script — the words and numbers stay the same.

## Scenes

### 1 — Title (0:00–0:18)
> Holders and DAOs never know when sell pressure is coming. Unlock cliffs,
> treasury wallets, big-holder concentration — the signals live in three
> different places and nobody reads them together. Unlock Sentinel reads them
> together, every day, on its own.

### 2 — The scan, live table (0:18–0:47)
> Every morning it scans twelve established Solana tokens — Jupiter, Raydium,
> Pyth, Jito, and the rest. CoinGecko gives it the locked supply: Jupiter
> still has sixty-six point eight percent of max supply locked — about one
> point two nine billion dollars that cannot trade yet. CoinGecko onchain data
> gives it the holders: the top ten Jupiter wallets control sixty-four point
> seven percent.

### 3 — Sourced numbers (0:47–1:07)
> Raydium is the second HIGH alert: fifty-one point four percent locked, and
> the top ten holders control eighty-three percent. Nine tokens sit at
> ELEVATED, one at WATCH. Every number in the scan cites its CoinGecko
> endpoint and fetch time — each figure traces back to the data behind it.

### 4 — The cross-check (1:07–1:34)
> Then it checks CoinGecko against Solana itself. For ten of eleven tokens
> the two sources agree. For Jito they don't: CoinGecko says total supply is
> one billion; the chain says nine hundred eighty-five point eight million.
> The Sentinel doesn't pick a winner — it prints CONFLICT and shows both
> numbers. And when the public RPC rate-limits it, it says so instead of
> pretending.

### 5 — Honest limit + decision log (1:34–2:12)
> One thing it will not do: invent a vesting calendar. CoinGecko's API has no
> per-date unlock endpoint — we checked, it's a 404 — so the Sentinel measures
> the unlock pace itself, day over day, and says unknown on day one instead of
> guessing. Every alert goes into a decision log with an outcome date. In
> seven and thirty days the agent checks what the price actually did — so you
> can verify whether the warning was right. For context: the whole watchlist
> fell twenty-eight to fifty-eight percent in the last thirty days.

### 6 — Run it yourself (2:12–2:36)
> Judges can run it in five minutes: clone, add a CoinGecko key, npm run
> daily. Zero dependencies, read-only — it never sends a transaction. The
> daily scan runs on GitHub Actions and the demo site rebuilds itself every
> morning. Unlock Sentinel — repo and live demo in the description. Data:
> CoinGecko API.

## Facts used (all from scan 2026-12-06)

- HIGH 2: JUP (66.8% locked, $1,288,867,377, top-10 64.7%), RAY (51.4%,
  $308,694,533, top-10 83.0%). ELEVATED 9, WATCH 1 (SOL).
- JTO supply CONFLICT: CoinGecko 1,000,000,000 vs Solana RPC 985,840,286
  (−1.416%). 10 of 11 tokens match on supply.
- `getTokenLargestAccounts`: HTTP 429 on all 11 mints — recorded, not hidden.
- Measured 30d unlock pace: JTO 2.02%, HNT 2.83% of circulating supply.
- Outcome baseline (30d windows ending 2026-12-05): SOL −41.4%, JTO −58.3%,
  DRIFT −50.5%; watchlist −28% to −58%.
- First alerts' outcomes due 2026-12-12 (+7d) / 2027-01-04 (+30d).
