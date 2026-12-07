// Unlock Sentinel — static site renderer (GitHub Pages fallback).
// Reads the latest data/scan-*.json + baseline + decision log and regenerates
// docs/index.html + two SVG charts from REAL scan numbers (no mock data).
// If the server ever dies, this page is the demo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decisionFor, cgCoinUrl, solscanUrl } from "./config.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");
const DOCS = path.join(ROOT, "docs");
const latest = fs.readdirSync(DATA).filter((f) => f.startsWith("scan-")).sort().at(-1);
if (!latest) { console.log("No scan yet — run npm run scan first."); process.exit(0); }
const scan = JSON.parse(fs.readFileSync(path.join(DATA, latest), "utf8"));
const baselineFile = fs.readdirSync(DATA).filter((f) => f.startsWith("baseline-")).sort().at(-1);
const baseline = baselineFile ? JSON.parse(fs.readFileSync(path.join(DATA, baselineFile), "utf8")) : null;
const log = fs.existsSync(path.join(DATA, "decision-log.jsonl"))
  ? fs.readFileSync(path.join(DATA, "decision-log.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))
  : [];
const tokens = scan.tokens.filter((t) => !t.error);
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const pct1 = (x) => (x === null || x === undefined ? "unknown" : (x * 100).toFixed(1) + "%");
const usd = (x) => (x === null || x === undefined ? "unknown" : "$" + Number(x).toLocaleString("en-US", { maximumFractionDigits: 0 }));
const levelColor = { HIGH: "#c0392b", ELEVATED: "#d48806", WATCH: "#5b7a5b" };

// --- SVG bar chart (locked % of max supply) ---
function barChart(rows, title) {
  const W = 720, H = 40 + rows.length * 34, maxV = 100;
  const bars = rows.map((r, i) => {
    const y = 36 + i * 34, v = r.value === null ? 0 : r.value;
    const w = (v / maxV) * 520;
    return `<text x="0" y="${y + 12}" font-size="13" fill="#222">${esc(r.label)}</text>`
      + `<rect x="90" y="${y}" width="${w}" height="18" fill="${r.color}"/>`
      + `<text x="${100 + w}" y="${y + 13}" font-size="12" fill="#444">${r.value === null ? "unknown" : v.toFixed(1) + "%"}</text>`;
  }).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" role="img" aria-label="${esc(title)}"><text x="0" y="18" font-size="15" font-weight="bold" fill="#111">${esc(title)}</text>${bars}</svg>`;
}
const lockedRows = [...tokens].sort((a, b) => (b.supply.lockedPct ?? -1) - (a.supply.lockedPct ?? -1))
  .map((t) => ({ label: t.symbol, value: t.supply.lockedPct !== null ? t.supply.lockedPct * 100 : null, color: levelColor[t.alert.level] }));
const top10Rows = [...tokens].filter((t) => t.holders.top10Pct !== null).sort((a, b) => b.holders.top10Pct - a.holders.top10Pct)
  .map((t) => ({ label: t.symbol, value: t.holders.top10Pct * 100, color: "#2f5d8a" }));
fs.mkdirSync(path.join(DOCS, "charts"), { recursive: true });
fs.writeFileSync(path.join(DOCS, "charts", "locked-supply.svg"), barChart(lockedRows, `Locked supply (% of max) — ${scan.date}`));
fs.writeFileSync(path.join(DOCS, "charts", "top10-concentration.svg"), barChart(top10Rows, `Top-10 holders (% of supply) — ${scan.date}`));

const high = tokens.filter((t) => t.alert.level === "HIGH");
const elev = tokens.filter((t) => t.alert.level === "ELEVATED");
const rowsHtml = tokens.map((t) => {
  const rc = t.rpcCrossCheck.supply?.status || (t.rpcCrossCheck.rpcSupplyError ? "RPC 429/unavailable" : "n/a");
  const dec = t.decision || decisionFor(t.alert.level, t.unlockPace.projected30dPctOfCirc);
  const rcHtml = t.mint && rc !== "n/a" ? `<a href="${solscanUrl(t.mint)}">${rc}</a>` : rc;
  return `<tr><td><b><a href="${cgCoinUrl(t.id)}">${t.symbol}</a></b><br><small>${esc(t.name)}</small></td>`
    + `<td><span class="badge" style="background:${levelColor[t.alert.level]}">${t.alert.level}${t.holders.moving.length ? " +MOVING" : ""}</span><br><small>${esc(t.alert.reason)}</small></td>`
    + `<td><b>${dec.action}</b><br><small>${esc(dec.reason)}</small></td>`
    + `<td>$${t.priceUsd < 0.01 ? t.priceUsd.toFixed(6) : t.priceUsd.toFixed(4)}<br><small>7d ${t.priceChange7dPct?.toFixed(1) ?? "?"}% · 30d ${t.priceChange30dPct?.toFixed(1) ?? "?"}%</small></td>`
    + `<td>${pct1(t.supply.lockedPct)}<br><small>${usd(t.supply.lockedUsd)}</small></td>`
    + `<td>${pct1(t.holders.top10Pct)}<br><small>top-1 ${pct1(t.holders.top1Pct)}</small></td>`
    + `<td>${t.unlockPace.projected30dPctOfCirc !== null ? (t.unlockPace.projected30dPctOfCirc * 100).toFixed(2) + "%" : "unknown (day 1)"}</td>`
    + `<td>${rcHtml}</td></tr>`;
}).join("\n");

// --- Full trace for the top HIGH token: one view, every number linked (P1-2) ---
const traceToken = tokens.find((t) => t.alert.level === "HIGH");
const traceHtml = traceToken ? (() => {
  const t = traceToken;
  const dec = t.decision || decisionFor(t.alert.level, t.unlockPace.projected30dPctOfCirc);
  const sup = t.rpcCrossCheck.supply;
  return `<h2>Trace — ${t.symbol}, step by step (every number linked to its source)</h2>
<p>The single most alarming token this scan, traced end to end. Nothing here is asserted — click through.</p>
<table><tr><th>Step</th><th>What</th><th>Value</th><th>Source</th></tr>
<tr><td>1</td><td>Price + 7d/30d change</td><td>$${t.priceUsd.toFixed(4)} · 7d ${t.priceChange7dPct?.toFixed(1)}% · 30d ${t.priceChange30dPct?.toFixed(1)}%</td><td><a href="${cgCoinUrl(t.id)}">CoinGecko — ${t.name} coin page</a> (<code>GET /coins/markets</code>, fetched ${esc(t.supply.source?.fetchedAt || scan.scannedAt)})</td></tr>
<tr><td>2</td><td>Locked supply</td><td>${pct1(t.supply.lockedPct)} of max · ${usd(t.supply.lockedUsd)}</td><td><a href="${cgCoinUrl(t.id)}">CoinGecko — circulating/total/max supply</a></td></tr>
<tr><td>3</td><td>RPC cross-check — total supply</td><td>CoinGecko ${sup ? Number(sup.cgTotal).toLocaleString("en-US", { maximumFractionDigits: 0 }) : "?"} vs Solana RPC ${sup ? Number(sup.rpcTotal).toLocaleString("en-US", { maximumFractionDigits: 0 }) : "?"} → <b>${sup?.status || "n/a"}</b>${sup ? ` (${sup.diffPct}%)` : ""}</td><td><a href="${solscanUrl(t.mint)}">Solscan — ${t.symbol} token</a> (<code>getTokenSupply</code>)</td></tr>
<tr><td>4</td><td>Top-10 holder concentration</td><td>${pct1(t.holders.top10Pct)} · top-1 ${pct1(t.holders.top1Pct)} · ${t.holders.moving.length} holder(s) moved since last scan</td><td><a href="${cgCoinUrl(t.id)}">CoinGecko onchain</a> (<code>GET /onchain/…/top_holders</code>) × Solana RPC (<code>getTokenLargestAccounts</code>)</td></tr>
<tr><td>5</td><td>Decision + reason</td><td><b>${dec.action}</b> — ${esc(dec.reason)} ${esc(t.alert.reason)}</td><td>Unlock Sentinel rule (see README) — a Sentinel decision, not a CoinGecko field</td></tr>
</table>`;
})() : "";

// --- Decisions & risk, per token (P1-5 + P2-2) ---
const riskHtml = `<h2>Decisions &amp; risk — ${scan.date}</h2>
<p>What the agent tells a holder to do, and what is at stake. Projected 30d USD = measured 1-day pace × 30 × today's price — a 1-day pace is noisy, so treat it as an order of magnitude, not a forecast.</p>
<table><tr><th>Token</th><th>Decision</th><th>30d risk (INFERRED)</th><th>Price context</th><th>What would invalidate the flag</th></tr>
${tokens.map((t) => {
  const dec = t.decision || decisionFor(t.alert.level, t.unlockPace.projected30dPctOfCirc);
  const r = t.risk30d || {};
  // Scans written before risk30d existed (5–7 Dec) carry the same numbers in
  // unlockPace — fall back to them so the table never says "unknown" where a
  // measured pace exists (main table above shows it). USD = pace × circ × price.
  const pace30 = (r.projectedPctOfCirc !== null && r.projectedPctOfCirc !== undefined)
    ? r.projectedPctOfCirc : t.unlockPace.projected30dPctOfCirc;
  const usd30 = (r.projectedUsd !== null && r.projectedUsd !== undefined)
    ? r.projectedUsd
    : (pace30 !== null && pace30 !== undefined && t.supply.circulating !== null && t.priceUsd !== null
      ? pace30 * t.supply.circulating * t.priceUsd : null);
  const proj = pace30 !== null && pace30 !== undefined
    ? `${(pace30 * 100).toFixed(2)}% of circulating (~${usd(usd30)})`
    : "unknown (day 1)";
  const inv = r.invalidatedIf || (t.alert.level === "HIGH" ? "Flag clears if locked < 50% AND top-10 < 40% AND 30d pace < 5%." : t.alert.level === "ELEVATED" ? "Flag clears if locked < 30% AND top-10 < 40% AND 30d pace < 2%." : "No flag to clear.");
  return `<tr><td><b>${t.symbol}</b> (${t.alert.level})</td><td><b>${dec.action}</b></td><td>${proj}</td><td>7d ${t.priceChange7dPct?.toFixed(1) ?? "?"}% · 30d ${t.priceChange30dPct?.toFixed(1) ?? "?"}%</td><td>${esc(inv)}</td></tr>`;
}).join("\n")}</table>`;

const baselineHtml = baseline ? `<h2>Outcome baseline — BACKTESTED (what the last 30 days actually did)</h2>
<p><b>Backtest, not a live forward result.</b> Realized price change over windows <b>ending ${baseline.date}</b> (CoinGecko <code>/coins/{id}/market_chart</code>, computed ${baseline.date} by <code>npm run backfill</code>). This is the record a warning issued 30/7 days ago would have faced. Live alerts' own outcomes are in the decision log below — all still <b>pending</b>, because the first +7d outcome matures 2026-12-12 and the first +30d outcome matures 2027-01-04.</p>
<table><tr><th>Token</th><th>30d realized</th><th>7d realized</th></tr>
${baseline.tokens.map((b) => `<tr><td><b>${b.symbol}</b></td><td>${b.window30d ? b.window30d.changePct + "%" : "error"}</td><td>${b.window7d ? b.window7d.changePct + "%" : "error"}</td></tr>`).join("\n")}</table>` : "";

const logHtml = log.length ? `<h2>Decision log — LIVE (verifiable)</h2>
<p>Every alert, with its outcome dates. Outcomes are filled in by <code>npm run outcome</code> once the window passes. A cell reads <b>pending — matures [date]</b> until then; nothing is scored before its date.</p>
<table><tr><th>Date</th><th>Token</th><th>Level</th><th>Decision</th><th>Locked %</th><th>Top-10</th><th>Outcome due 7d</th><th>Outcome due 30d</th><th>Outcome 7d</th><th>Outcome 30d</th></tr>
${[...log].reverse().slice(0, 60).map((e) => `<tr><td>${e.date}</td><td>${e.symbol}</td><td>${e.level}</td><td>${e.decision || decisionFor(e.level, e.projected30dPctOfCirc).action}</td><td>${pct1(e.lockedPct)}</td><td>${pct1(e.top10Pct)}</td><td>${e.outcomeDue7d}</td><td>${e.outcomeDue30d}</td><td>${e.outcome7d ? e.outcome7d.changePct + "%" : "pending — matures " + e.outcomeDue7d}</td><td>${e.outcome30d ? e.outcome30d.changePct + "%" : "pending — matures " + e.outcomeDue30d}</td></tr>`).join("\n")}</table>` : "";

// --- Run history: the agent runs on its own (P1-3) ---
const scanFiles = fs.readdirSync(DATA).filter((f) => f.startsWith("scan-")).sort();
const lastDate = scan.date;
const nextRun = (() => { const d = new Date(lastDate + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();
const runHtml = `<h2>Run history — the agent runs on its own</h2>
<p>Daily scans so far (GitHub Actions, 08:00 WIB): <b>${scanFiles.map((f) => f.replace("scan-", "").replace(".json", "")).join(" · ")}</b>. Next scheduled run: <b>${nextRun} 08:00 WIB</b> (<a href="https://github.com/jr11ikhsan/unlock-sentinel/actions/workflows/daily.yml">workflow runs</a>). No manual trigger is needed — the site rebuilds itself after every run.</p>`;

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Unlock Sentinel — daily sell-pressure watch for Solana tokens</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:1020px;margin:0 auto;padding:24px;color:#1a1a1a;line-height:1.5}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}th{background:#f2f2f2}.badge{color:#fff;padding:2px 8px;border-radius:10px;font-size:12px}h1{margin-bottom:0}code{background:#f2f2f2;padding:1px 4px;border-radius:3px}img{max-width:100%}.muted{color:#555}</style></head><body>
<h1>🔓 Unlock Sentinel</h1>
<p><b>Autonomous daily agent watching unlock &amp; treasury sell-pressure windows for established Solana tokens.</b><br>
<span class="muted">Latest scan: ${scan.date} · ${scan.scannedAt} · ${tokens.length} tokens · 🔴 HIGH ${high.length} · 🟡 ELEVATED ${elev.length} · ⚪ WATCH ${tokens.length - high.length - elev.length}</span></p>
<p><b>For Solana holders and treasuries:</b> a daily agent that flags which of 12 large Solana tokens faces unlock/treasury sell pressure in the next 30 days — <b>with every number linked to its source</b>.</p>
<p>Each number below cites its CoinGecko endpoint + fetch time in <code>data/scan-${scan.date}.json</code>. No verdicts, no PASS/FAIL — a warning with traceable numbers, and a decision log that can be checked 7 and 30 days later.</p>
<h2>Sell-pressure windows — ${scan.date}</h2>
<p><b>Proj. unlock pace 30d (INFERRED)</b> = projection from the measured day-over-day change in CoinGecko circulating supply (pace × 30 days), <b>not a vesting date</b>. CoinGecko has no unlock/vesting endpoint. A 1-day pace is noisy — the projection swings until several days of pace are measured.</p>
<table><tr><th>Token</th><th>Alert</th><th>Decision</th><th>Price</th><th>Locked supply</th><th>Top-10 hold</th><th>Proj. unlock pace 30d (INFERRED)</th><th>RPC cross-check</th></tr>
${rowsHtml}</table>
${traceHtml}
${riskHtml}
<h2>Locked supply</h2><img src="charts/locked-supply.svg" alt="Locked supply chart">
<h2>Holder concentration</h2><img src="charts/top10-concentration.svg" alt="Top-10 concentration chart">
${baselineHtml}
${logHtml}
${runHtml}
<h2>Limitations</h2>
<ul>
<li><b>No CoinGecko unlock endpoint exists</b> (verified 2026-12-06: <code>/coins/{id}/tokenomics</code> → 404; no unlock fields in <code>/coins/{id}</code>; confirmed against the official endpoint overview, 2026-12-07). The Sentinel therefore does <b>not</b> claim a vesting calendar. Its 7/30-day window is built from three measured signals: locked-supply % (CoinGecko), the realized unlock pace (day-over-day change in circulating supply, tracked by the agent itself), and top-10 holder concentration + movement (CoinGecko onchain × Solana RPC). "Unknown" is reported as unknown; if the public RPC rate-limits (429), the cross-check says so.</li>
<li><b>Alert levels, scores and decisions are computed by Unlock Sentinel — they are not CoinGecko fields.</b></li>
<li><b>The 12-token universe is a scope choice, not the whole market.</b> Established Solana tokens only; new pools are out of scope by design.</li>
<li><b>A 1-day measured pace is noisy.</b> The 30d projection is pace × 30 from as little as one day of history; it stabilises as more scans accumulate.</li>
<li><b>Backtested outcomes do not predict future moves.</b> The baseline shows what past windows did; live outcomes are pending until their dates.</li>
<li><b>A HIGH alert is a warning, not a price prediction.</b></li>
</ul>
<p><b>Why Solana:</b> all 12 tokens are SPL tokens, so supply and largest holders are verifiable on-chain via Solana RPC in seconds — no exchange API needed.</p>
<p><a href="https://github.com/jr11ikhsan/unlock-sentinel">Source on GitHub</a> · Built for the CoinGecko API × Superteam Long Tail hackathon (AI Agents track).<br><span class="muted"><a href="https://www.coingecko.com">Powered by CoinGecko</a> — prices, supply, holder and chart data © CoinGecko. Alert levels, scores and decisions are Unlock Sentinel's own, not CoinGecko fields. Not financial advice. Independent hackathon entry; not affiliated with CoinGecko, Superteam, or any token project listed.</span></p>
</body></html>`;
fs.writeFileSync(path.join(DOCS, "index.html"), html);
console.log(`Rendered docs/index.html + 2 charts from ${latest}`);
