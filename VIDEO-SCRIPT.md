# Unlock Sentinel — Demo Video Script (max 3:00)

Record as a screen recording with voiceover. Target: 2:45. Upload to YouTube
(channel: Ichan Jr @IchanJr-o4x), Public/Unlisted — must be openable by anyone.

## 0:00–0:20 — The problem (show the live site)
> "Holders and DAOs never know when sell pressure is coming. Unlock cliffs,
> treasury wallets, big-holder concentration — the signals live in three
> different places and nobody reads them together. Unlock Sentinel reads them
> together, every day, on its own."

Show: https://jr11ikhsan.github.io/unlock-sentinel/ — the table with HIGH /
ELEVATED / WATCH.

## 0:20–1:00 — The scan (show the brief + raw data)
> "Every morning it scans twelve established Solana tokens — Jupiter,
> Raydium, Pyth, Jito, and the rest. CoinGecko gives it the locked supply:
> Jupiter still has 66.8% of max supply locked — 1.2 billion dollars that
> cannot trade yet. CoinGecko onchain data gives it the holders: the top ten
> Jupiter wallets control 64.7%."

Show: `briefs/brief-2026-12-05.md`, then `data/scan-2026-12-05.json`
(highlight one token's `source.endpoint` + `fetchedAt` — every number cites
its endpoint).

## 1:00–1:40 — The cross-check (show the JTO conflict)
> "Then it checks CoinGecko against Solana itself. For ten of eleven tokens
> the two sources agree to four decimal places. For Jito they don't:
> CoinGecko says total supply is one billion, the chain says 985.8 million.
> The Sentinel doesn't pick a winner — it prints CONFLICT and shows both
> numbers. And when the public RPC rate-limits it, it says so instead of
> pretending."

Show: brief table row JTO = CONFLICT; `rpcCrossCheck` block in the JSON.

## 1:40–2:20 — The honest limit + the outcome log (show the decision log)
> "One thing it will not do: invent a vesting calendar. CoinGecko's API has
> no per-date unlock endpoint — we checked, it's a 404 — so the Sentinel
> measures the unlock pace itself, day over day, and says 'unknown' on day
> one instead of guessing. And every alert goes into a decision log with an
> outcome date. In seven and thirty days the agent checks what the price
> actually did — so you can verify whether the warning was right."

Show: `data/decision-log.jsonl` (outcomeDue dates), `data/baseline-2026-12-05.json`
(the whole watchlist fell 28–58% in 30 days — the context the warnings sit in).

## 2:20–2:45 — Run it yourself (show the README + terminal)
> "Judges can run it in five minutes: clone, add a CoinGecko key, `npm run
> daily`. Zero dependencies, read-only — it never sends a transaction. The
> daily scan runs on GitHub Actions and the demo site rebuilds itself every
> morning."

Show: terminal `npm run daily` output (short), README "Run it" section.
End card: repo URL + live site URL + "Data: CoinGecko API".
