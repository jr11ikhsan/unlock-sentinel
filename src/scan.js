// Unlock Sentinel — daily scan.
// Pipeline per token:
//   1. CoinGecko /coins/markets  -> price, mcap, circulating/total/max supply, 7d/30d change
//   2. CoinGecko onchain top_holders -> top-10 concentration + balances
//   3. Solana RPC getTokenSupply + getTokenLargestAccounts -> cross-check (429-tolerant)
//   4. Deterministic pressure-window math (see config.js) -> WATCH / ELEVATED / HIGH
//   5. Append decision log (verifiable in 7/30 days) + daily brief + state history.
// Every number carries { source endpoint, fetched_at }. "unknown" stays unknown.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WATCHLIST, THRESHOLDS, decisionFor } from "./config.js";
import { markets, topHolders, sleep } from "./coingecko.js";
import { tokenSupply, largestAccounts } from "./solana.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");
const BRIEFS = path.join(ROOT, "briefs");

// Load local .env (dev only; CI uses repo secrets). Never log values.
// The .env file is gitignored and absent in CI — skip silently there.
const envPath = path.join(ROOT, ".env");
if (fs.existsSync(envPath)) for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

const today = new Date().toISOString().slice(0, 10);
const statePath = path.join(DATA, "state.json");
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, "utf8")) : { tokens: {} };
const pct = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? null : +(x * 100).toFixed(d));
const fmt = (x, d = 2) =>
  x === null || x === undefined ? "unknown" : Number(x).toLocaleString("en-US", { maximumFractionDigits: d });

function levelFor({ lockedPct, top10Pct, proj30PctOfCirc }) {
  if (
    (lockedPct !== null && top10Pct !== null && lockedPct >= THRESHOLDS.highLocked && top10Pct >= THRESHOLDS.highTop10) ||
    (proj30PctOfCirc !== null && proj30PctOfCirc >= THRESHOLDS.highProj30)
  ) return "HIGH";
  if (
    (lockedPct !== null && lockedPct >= THRESHOLDS.elevLocked) ||
    (top10Pct !== null && top10Pct >= THRESHOLDS.highTop10) ||
    (proj30PctOfCirc !== null && proj30PctOfCirc >= THRESHOLDS.elevProj30)
  ) return "ELEVATED";
  return "WATCH";
}

async function main() {
  fs.mkdirSync(DATA, { recursive: true });
  fs.mkdirSync(BRIEFS, { recursive: true });
  const scannedAt = new Date().toISOString();
  const { data: mkt, endpoint: mktEp, fetchedAt: mktAt } = await markets(WATCHLIST.map((t) => t.id));
  const byId = Object.fromEntries(mkt.map((c) => [c.id, c]));
  const results = [];

  for (const t of WATCHLIST) {
    const c = byId[t.id];
    if (!c) { results.push({ id: t.id, symbol: t.symbol, error: "no CoinGecko markets row" }); continue; }
    const price = c.current_price ?? null;
    const circ = c.circulating_supply ?? null;
    const total = c.total_supply ?? null;
    const max = c.max_supply ?? null;
    const base = max ?? total;
    const locked = base !== null && circ !== null ? base - circ : null;
    const lockedPct = base && circ !== null ? (base - circ) / base : null;
    const lockedUsd = locked !== null && price !== null ? locked * price : null;

    // Realized unlock pace from OUR OWN state history (measured, never assumed).
    const prev = state.tokens[t.id]?.history?.at(-1);
    let pacePerDay = null, paceDays = null;
    if (prev && prev.circulating_supply !== null && circ !== null) {
      const days = Math.max(1, Math.round((Date.parse(today) - Date.parse(prev.date)) / 86400000));
      pacePerDay = (circ - prev.circulating_supply) / days;
      paceDays = days;
    }
    const proj = (days) => (pacePerDay !== null && circ ? (pacePerDay * days) / circ : null);
    const proj7 = proj(7), proj30 = proj(30);

    // Top holders (CoinGecko onchain) + movement vs prior scan.
    let holders = { holders: [], endpoint: null, fetchedAt: null, error: null };
    if (t.mint) { holders = await topHolders(t.mint, 10); await sleep(150); }
    console.log(`  ${t.symbol}: CG done (locked=${lockedPct !== null ? (lockedPct * 100).toFixed(1) + "%" : "unknown"}, holders=${holders.holders.length}) — RPC cross-check…`);
    const top10 = holders.holders.slice(0, 10);
    const top10Pct = top10.length ? top10.reduce((s, h) => s + (h.percentage || 0), 0) / 100 : null;
    const top1Pct = top10.length ? top10[0].percentage / 100 : null;
    const prevHolders = prev?.top10 || [];
    const moving = top10
      .map((h) => {
        const p = prevHolders.find((x) => x.address === h.address);
        if (!p) return null;
        const d = h.amount - p.amount;
        return Math.abs(d) > 0 ? { address: h.address, rank: h.rank, deltaTokens: +d.toFixed(2), deltaPctOfHolding: +(d / p.amount * 100).toFixed(2) } : null;
      })
      .filter(Boolean);

    // Solana RPC cross-check (supply + largest accounts). 429-tolerant; conflicts shown, never scored away.
    let rpcSupply = null, rpcLargest = null;
    if (t.mint) {
      rpcSupply = await tokenSupply(t.mint);
      await sleep(300);
      rpcLargest = await largestAccounts(t.mint, 10);
      await sleep(300);
    }
    const rpcTotal = rpcSupply?.uiAmount ?? null;
    const supplyConflict =
      rpcTotal !== null && total !== null
        ? { cgTotal: total, rpcTotal, diffPct: +(((rpcTotal - total) / total) * 100).toFixed(4), status: Math.abs((rpcTotal - total) / total) <= 0.01 ? "match" : "CONFLICT" }
        : null;
    const rpcTop1 = rpcLargest?.accounts?.[0] ?? null;
    const rpcTop1Pct = rpcTop1 && rpcTotal ? rpcTop1.uiAmount / rpcTotal : null;
    const holderConflict =
      rpcTop1Pct !== null && top1Pct !== null
        ? { cgTop1Pct: +top1Pct.toFixed(4), rpcTop1Pct: +rpcTop1Pct.toFixed(4), status: Math.abs(rpcTop1Pct - top1Pct) <= 0.02 ? "match" : "CONFLICT" }
        : null;

    const level = levelFor({ lockedPct, top10Pct, proj30PctOfCirc: proj30 });
    const decision = decisionFor(level, proj30);
    // 30d risk, from measured numbers only: projected tokens × today's price.
    // proj30 is a 1-day measured pace × 30 — noisy; the brief and site say so.
    const projUsd30 = proj30 !== null && circ !== null && price !== null ? +(proj30 * circ * price).toFixed(2) : null;
    const risk30d = {
      projectedPctOfCirc: proj30,
      projectedUsd: projUsd30,
      priceChange7dPct: c.price_change_percentage_7d_in_currency ?? null,
      priceChange30dPct: c.price_change_percentage_30d_in_currency ?? null,
      invalidatedIf: level === "HIGH"
        ? "Flag clears if locked < 50% AND top-10 < 40% AND 30d pace < 5% on a later scan."
        : level === "ELEVATED"
        ? "Flag clears if locked < 30% AND top-10 < 40% AND 30d pace < 2% on a later scan."
        : "No flag to clear.",
    };
    const rec = {
      id: t.id, symbol: t.symbol, name: t.name, mint: t.mint, date: today, scannedAt,
      priceUsd: price, marketCapUsd: c.market_cap ?? null,
      priceChange7dPct: c.price_change_percentage_7d_in_currency ?? null,
      priceChange30dPct: c.price_change_percentage_30d_in_currency ?? null,
      supply: {
        circulating: circ, total, max, locked, lockedPct: lockedPct !== null ? +lockedPct.toFixed(4) : null,
        lockedUsd: lockedUsd !== null ? +lockedUsd.toFixed(2) : null,
        source: { endpoint: mktEp, fetchedAt: mktAt },
      },
      unlockPace: {
        tokensPerDay: pacePerDay !== null ? +pacePerDay.toFixed(2) : null,
        measuredOverDays: paceDays,
        projected7dPctOfCirc: proj7 !== null ? +proj7.toFixed(4) : null,
        projected30dPctOfCirc: proj30 !== null ? +proj30.toFixed(4) : null,
        note: pacePerDay === null
          ? "No prior scan yet — pace unknown until day 2. No calendar is assumed."
          : "Measured day-over-day change in CoinGecko circulating_supply.",
      },
      holders: {
        top10Pct: top10Pct !== null ? +top10Pct.toFixed(4) : null,
        top1Pct: top1Pct !== null ? +top1Pct.toFixed(4) : null,
        top1Address: top10[0]?.address ?? null,
        top10: top10.map((h) => ({ rank: h.rank, address: h.address, amount: h.amount, percentage: h.percentage, valueUsd: h.valueUsd })),
        moving,
        source: { endpoint: holders.endpoint, fetchedAt: holders.fetchedAt, error: holders.error || null },
        note: t.mint ? null : "Native SOL has no token mint — holder data not applicable.",
      },
      rpcCrossCheck: {
        supply: supplyConflict,
        top1Holder: holderConflict,
        rpcSupplyError: rpcSupply?.error || null,
        rpcLargestError: rpcLargest?.error || null,
        source: { supplyEndpoint: rpcSupply?.endpoint || null, largestEndpoint: rpcLargest?.endpoint || null, fetchedAt: rpcSupply?.fetchedAt || null },
      },
      window7d: {
        lockedPctOfMax: lockedPct !== null ? pct(lockedPct) : null,
        projectedUnlockPctOfCirc: proj7 !== null ? pct(proj7) : null,
        top10Moving: moving.length,
      },
      window30d: {
        lockedPctOfMax: lockedPct !== null ? pct(lockedPct) : null,
        projectedUnlockPctOfCirc: proj30 !== null ? pct(proj30) : null,
        top10Moving: moving.length,
      },
      alert: { level, moving: moving.length > 0, reason: levelReason(level, { lockedPct, top10Pct, proj30 }) },
      decision,
      risk30d,
      outcomeDue: {
        date7d: addDays(today, 7), date30d: addDays(today, 30),
        checked7d: null, checked30d: null, // filled by src/outcome.js
      },
    };
    results.push(rec);
    const hist = state.tokens[t.id]?.history || [];
    hist.push({ date: today, circulating_supply: circ, total_supply: total, max_supply: max, price_usd: price, locked_pct: rec.supply.lockedPct, top10_pct: rec.holders.top10Pct, top10: rec.holders.top10, level });
    state.tokens[t.id] = { ...t, history: hist.slice(-90) };
    console.log(`${t.symbol.padEnd(6)} ${level.padEnd(8)} locked=${rec.supply.lockedPct !== null ? (rec.supply.lockedPct * 100).toFixed(1) + "%" : "unknown"} top10=${rec.holders.top10Pct !== null ? (rec.holders.top10Pct * 100).toFixed(1) + "%" : "n/a"} rpc=${supplyConflict?.status || rpcSupply?.error ? (supplyConflict?.status || "rpc_error") : "n/a"}`);
  }

  fs.writeFileSync(path.join(DATA, `scan-${today}.json`), JSON.stringify({ date: today, scannedAt, tokens: results }, null, 2));
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
  const logPath = path.join(DATA, "decision-log.jsonl");
  for (const r of results) {
    fs.appendFileSync(logPath, JSON.stringify({
      date: r.date, id: r.id, symbol: r.symbol, level: r.alert.level, reason: r.alert.reason,
      priceUsd: r.priceUsd, lockedPct: r.supply.lockedPct, lockedUsd: r.supply.lockedUsd,
      top10Pct: r.holders.top10Pct, movingHolders: r.holders.moving.length,
      projected7dPctOfCirc: r.unlockPace.projected7dPctOfCirc, projected30dPctOfCirc: r.unlockPace.projected30dPctOfCirc,
      projected30dUsd: r.risk30d.projectedUsd, decision: r.decision.action,
      supplyCrossCheck: r.rpcCrossCheck.supply?.status || r.rpcCrossCheck.rpcSupplyError || "n/a",
      outcomeDue7d: r.outcomeDue.date7d, outcomeDue30d: r.outcomeDue.date30d,
      outcome7d: null, outcome30d: null, source: r.supply.source.endpoint, fetchedAt: r.supply.source.fetchedAt,
    }) + "\n");
  }
  writeBrief(results, today, scannedAt);
  console.log(`\nScan done: ${results.length} tokens, ${results.filter((r) => r.alert.level === "HIGH").length} HIGH, ${results.filter((r) => r.alert.level === "ELEVATED").length} ELEVATED. Files: data/scan-${today}.json, briefs/brief-${today}.md`);
}

function levelReason(level, { lockedPct, top10Pct, proj30 }) {
  if (level === "HIGH") {
    if (proj30 !== null && proj30 >= THRESHOLDS.highProj30) return `Measured unlock pace projects >=5% of circulating supply unlocked in 30d (${(proj30 * 100).toFixed(2)}%).`;
    return `>=50% of max supply still locked (${(lockedPct * 100).toFixed(1)}%) AND top-10 holders control >=40% (${(top10Pct * 100).toFixed(1)}%).`;
  }
  if (level === "ELEVATED") {
    if (proj30 !== null && proj30 >= THRESHOLDS.elevProj30) return `Measured unlock pace projects >=2% of circulating supply unlocked in 30d (${(proj30 * 100).toFixed(2)}%).`;
    if (top10Pct !== null && top10Pct >= THRESHOLDS.highTop10) return `Top-10 holders control >=40% (${(top10Pct * 100).toFixed(1)}%).`;
    return `>=30% of max supply still locked (${(lockedPct * 100).toFixed(1)}%).`;
  }
  return "No threshold crossed.";
}

function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function writeBrief(results, date, scannedAt) {
  const byLevel = (l) => results.filter((r) => r.alert.level === l);
  const lines = [
    `# Unlock Sentinel — Daily Brief ${date}`,
    ``,
    `> Autonomous scan of ${results.length} established Solana tokens. Every number cites its endpoint + fetch time (see \`data/scan-${date}.json\`). Scan ran ${scannedAt}. Data: CoinGecko API.`,
    ``,
    `## Summary`,
    ``,
    `- 🔴 HIGH: ${byLevel("HIGH").length} — ${byLevel("HIGH").map((r) => r.symbol).join(", ") || "none"}`,
    `- 🟡 ELEVATED: ${byLevel("ELEVATED").length} — ${byLevel("ELEVATED").map((r) => r.symbol).join(", ") || "none"}`,
    `- ⚪ WATCH: ${byLevel("WATCH").length}`,
    ``,
    `## Sell-pressure windows (7d / 30d)`,
    ``,
    `| Token | Level | Decision | Price | Locked % of max | Locked value | Top-10 hold | Moving holders | Proj. unlock pace 30d — INFERRED (% of circ) | RPC cross-check |`,
    `|---|---|---|---|---|---|---|---|---|---|`,
    ...results.map((r) => {
      const rc = r.rpcCrossCheck.supply?.status || (r.rpcCrossCheck.rpcSupplyError ? "rpc 429/unavailable" : "n/a");
      return `| ${r.symbol} | ${r.alert.level}${r.holders.moving.length ? " +MOVING" : ""} | **${r.decision.action}** — ${r.decision.reason} | $${fmt(r.priceUsd, r.priceUsd < 0.01 ? 6 : 4)} | ${r.supply.lockedPct !== null ? (r.supply.lockedPct * 100).toFixed(1) + "%" : "unknown"} | ${r.supply.lockedUsd !== null ? "$" + fmt(r.supply.lockedUsd, 0) : "unknown"} | ${r.holders.top10Pct !== null ? (r.holders.top10Pct * 100).toFixed(1) + "%" : "n/a"} | ${r.holders.moving.length} | ${r.unlockPace.projected30dPctOfCirc !== null ? (r.unlockPace.projected30dPctOfCirc * 100).toFixed(2) + "%" : "unknown (day 1)"} | ${rc} |`;
    }),
    ``,
    `**INFERRED** = projection from the measured day-over-day change in CoinGecko circulating_supply (pace × 30 days), **not a vesting date**. CoinGecko has no unlock/vesting endpoint (verified against the official endpoint overview, 2026-12-07; \`/coins/{id}/tokenomics\` → 404). A 1-day pace is noisy — the 30d projection swings until several days of pace are measured.`,
    ``,
    `## What "pressure window" means here (honest limits)`,
    ``,
    `- CoinGecko's REST API exposes **no per-date vesting/unlock calendar** (verified 2026-12-06: \`/coins/{id}/tokenomics\` → 404, no unlock fields in \`/coins/{id}\`). The Sentinel therefore does **not** claim a calendar. The window is built from three measured signals: locked supply % (CoinGecko), the realized unlock pace (day-over-day change in circulating supply, tracked by the agent itself), and top-10 holder concentration + movement (CoinGecko onchain × Solana RPC).`,
    `- A HIGH alert is a warning to watch, not a prediction that price will fall. Every alert is logged in \`data/decision-log.jsonl\` with outcome dates +7d/+30d; \`npm run outcome\` checks what actually happened to the price and writes it back — no causal claim, just the record.`,
    `- Decisions are the agent's own, from the alert level: HIGH → TRIM / HEDGE, ELEVATED → HOLD + WATCH, WATCH → HOLD. A decision is a starting point for the holder, not advice — the log exists so anyone can check whether following it would have helped.`,
    `- "unknown" is reported as unknown. If RPC is rate-limited (429), the cross-check says so instead of silently using one source.`,
    ``,
    `## Per-token notes`,
    ``,
    ...results.map((r) => `- **${r.symbol}** (${r.alert.level}): ${r.alert.reason}${r.holders.moving.length ? ` ${r.holders.moving.length} top-10 holder(s) changed balance since last scan.` : ""}${r.rpcCrossCheck.supply?.status === "CONFLICT" ? ` ⚠️ SUPPLY CONFLICT: CoinGecko total ${fmt(r.rpcCrossCheck.supply.cgTotal, 0)} vs RPC ${fmt(r.rpcCrossCheck.supply.rpcTotal, 0)} (${r.rpcCrossCheck.supply.diffPct}%).` : ""}`),
    ``,
    `*Data: CoinGecko API — [Powered by CoinGecko](https://www.coingecko.com). Alert levels, scores and decisions are computed by Unlock Sentinel, not CoinGecko fields. Not financial advice.*`,
  ];
  fs.writeFileSync(path.join(BRIEFS, `brief-${date}.md`), lines.join("\n"));
}

main().catch((e) => { console.error(e); process.exit(1); });
