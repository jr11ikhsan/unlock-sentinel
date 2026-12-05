// Unlock Sentinel — static site renderer (GitHub Pages fallback).
// Reads the latest data/scan-*.json + baseline + decision log and regenerates
// docs/index.html + two SVG charts from REAL scan numbers (no mock data).
// If the server ever dies, this page is the demo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
  return `<tr><td><b>${t.symbol}</b><br><small>${esc(t.name)}</small></td>`
    + `<td><span class="badge" style="background:${levelColor[t.alert.level]}">${t.alert.level}${t.holders.moving.length ? " +MOVING" : ""}</span><br><small>${esc(t.alert.reason)}</small></td>`
    + `<td>$${t.priceUsd < 0.01 ? t.priceUsd.toFixed(6) : t.priceUsd.toFixed(4)}<br><small>7d ${t.priceChange7dPct?.toFixed(1) ?? "?"}% · 30d ${t.priceChange30dPct?.toFixed(1) ?? "?"}%</small></td>`
    + `<td>${pct1(t.supply.lockedPct)}<br><small>${usd(t.supply.lockedUsd)}</small></td>`
    + `<td>${pct1(t.holders.top10Pct)}<br><small>top-1 ${pct1(t.holders.top1Pct)}</small></td>`
    + `<td>${t.unlockPace.projected30dPctOfCirc !== null ? (t.unlockPace.projected30dPctOfCirc * 100).toFixed(2) + "%" : "unknown (day 1)"}</td>`
    + `<td>${rc}</td></tr>`;
}).join("\n");

const baselineHtml = baseline ? `<h2>Outcome baseline — what the last 30 days actually did</h2>
<p>Realized price change over windows <b>ending ${baseline.date}</b> (CoinGecko <code>/coins/{id}/market_chart</code>). This is the record a warning issued 30/7 days ago would have faced — the Sentinel checks its own alerts against reality the same way, 7 and 30 days after each alert.</p>
<table><tr><th>Token</th><th>30d realized</th><th>7d realized</th></tr>
${baseline.tokens.map((b) => `<tr><td><b>${b.symbol}</b></td><td>${b.window30d ? b.window30d.changePct + "%" : "error"}</td><td>${b.window7d ? b.window7d.changePct + "%" : "error"}</td></tr>`).join("\n")}</table>` : "";

const logHtml = log.length ? `<h2>Decision log (verifiable)</h2>
<p>Every alert, with its outcome dates. Outcomes are filled in by <code>npm run outcome</code> once the window passes — check back in 7/30 days.</p>
<table><tr><th>Date</th><th>Token</th><th>Level</th><th>Locked %</th><th>Top-10</th><th>Outcome due 7d</th><th>Outcome due 30d</th><th>Outcome 7d</th><th>Outcome 30d</th></tr>
${[...log].reverse().slice(0, 60).map((e) => `<tr><td>${e.date}</td><td>${e.symbol}</td><td>${e.level}</td><td>${pct1(e.lockedPct)}</td><td>${pct1(e.top10Pct)}</td><td>${e.outcomeDue7d}</td><td>${e.outcomeDue30d}</td><td>${e.outcome7d ? e.outcome7d.changePct + "%" : "pending"}</td><td>${e.outcome30d ? e.outcome30d.changePct + "%" : "pending"}</td></tr>`).join("\n")}</table>` : "";

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Unlock Sentinel — daily sell-pressure watch for Solana tokens</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:1020px;margin:0 auto;padding:24px;color:#1a1a1a;line-height:1.5}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}th{background:#f2f2f2}.badge{color:#fff;padding:2px 8px;border-radius:10px;font-size:12px}h1{margin-bottom:0}code{background:#f2f2f2;padding:1px 4px;border-radius:3px}img{max-width:100%}.muted{color:#555}</style></head><body>
<h1>🔓 Unlock Sentinel</h1>
<p><b>Autonomous daily agent watching unlock &amp; treasury sell-pressure windows for established Solana tokens.</b><br>
<span class="muted">Latest scan: ${scan.date} · ${scan.scannedAt} · ${tokens.length} tokens · 🔴 HIGH ${high.length} · 🟡 ELEVATED ${elev.length} · ⚪ WATCH ${tokens.length - high.length - elev.length}</span></p>
<p>Each number below cites its CoinGecko endpoint + fetch time in <code>data/scan-${scan.date}.json</code>. No verdicts, no PASS/FAIL — a warning with traceable numbers, and a decision log that can be checked 7 and 30 days later.</p>
<h2>Sell-pressure windows — ${scan.date}</h2>
<table><tr><th>Token</th><th>Alert</th><th>Price</th><th>Locked supply</th><th>Top-10 hold</th><th>Proj. unlock 30d</th><th>RPC cross-check</th></tr>
${rowsHtml}</table>
<h2>Locked supply</h2><img src="charts/locked-supply.svg" alt="Locked supply chart">
<h2>Holder concentration</h2><img src="charts/top10-concentration.svg" alt="Top-10 concentration chart">
${baselineHtml}
${logHtml}
<h2>Honest limits</h2>
<p>CoinGecko's REST API exposes <b>no per-date vesting/unlock calendar</b> (verified 2026-12-06: <code>/coins/{id}/tokenomics</code> → 404; no unlock fields in <code>/coins/{id}</code>). The Sentinel therefore does <b>not</b> claim a calendar. Its 7/30-day window is built from three measured signals: locked-supply % (CoinGecko), the realized unlock pace (day-over-day change in circulating supply, tracked by the agent itself), and top-10 holder concentration + movement (CoinGecko onchain × Solana RPC). "Unknown" is reported as unknown; if the public RPC rate-limits (429), the cross-check says so.</p>
<p><a href="https://github.com/jr11ikhsan/unlock-sentinel">Source on GitHub</a> · Built for the CoinGecko API × Superteam Long Tail hackathon (AI Agents track).<br><span class="muted">Data: CoinGecko API. Not financial advice.</span></p>
</body></html>`;
fs.writeFileSync(path.join(DOCS, "index.html"), html);
console.log(`Rendered docs/index.html + 2 charts from ${latest}`);
