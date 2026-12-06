// Unlock Sentinel — outcome tracking.
// Two modes:
//   --backfill : for each watchlist token, record the REALIZED price change over
//                the 30d and 7d windows ending today (what a warning issued 30/7
//                days ago would have faced). Written once at launch.
//   --check    : for decision-log entries whose +7d/+30d due date has passed,
//                fetch market_chart and record the realized price change.
//                No causal claim: the record says "price did X in the window",
//                never "the alert caused X".
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WATCHLIST } from "./config.js";
import { marketChart, sleep } from "./coingecko.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");
// .env is gitignored and absent in CI (secrets come from the environment) — skip silently there.
const envPath = path.join(ROOT, ".env");
if (fs.existsSync(envPath)) for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}
const today = new Date().toISOString().slice(0, 10);

function pctChange(prices, daysBack) {
  if (!prices?.length) return null;
  const end = prices[prices.length - 1][1];
  const target = Date.now() - daysBack * 86400000;
  let start = prices[0][1];
  for (const [ts, p] of prices) if (ts <= target) start = p;
  return { startPrice: start, endPrice: end, changePct: +(((end - start) / start) * 100).toFixed(2) };
}

async function backfill() {
  const out = { date: today, note: "Realized price change over windows ENDING today — the baseline a warning issued 7/30 days ago would have faced. Source: CoinGecko /coins/{id}/market_chart.", tokens: [] };
  for (const t of WATCHLIST) {
    try {
      const { data, endpoint, fetchedAt } = await marketChart(t.id, 31);
      const w30 = pctChange(data.prices, 30);
      const w7 = pctChange(data.prices, 7);
      out.tokens.push({ id: t.id, symbol: t.symbol, window30d: w30, window7d: w7, source: { endpoint, fetchedAt } });
      console.log(`${t.symbol.padEnd(6)} 30d ${w30?.changePct ?? "n/a"}%  7d ${w7?.changePct ?? "n/a"}%`);
    } catch (e) {
      out.tokens.push({ id: t.id, symbol: t.symbol, error: String(e.message || e).slice(0, 200) });
      console.log(`${t.symbol.padEnd(6)} ERROR ${String(e.message || e).slice(0, 80)}`);
    }
    await sleep(300);
  }
  fs.writeFileSync(path.join(DATA, `baseline-${today}.json`), JSON.stringify(out, null, 2));
  console.log(`Backfill written: data/baseline-${today}.json`);
}

async function check() {
  const logPath = path.join(DATA, "decision-log.jsonl");
  if (!fs.existsSync(logPath)) { console.log("No decision log yet — run npm run scan first."); return; }
  const lines = fs.readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  let updated = 0;
  const byId = {};
  for (const e of lines) (byId[e.id] ??= []).push(e);
  for (const [id, entries] of Object.entries(byId)) {
    const due = entries.filter((e) => (e.outcomeDue7d <= today && e.outcome7d === null) || (e.outcomeDue30d <= today && e.outcome30d === null));
    if (!due.length) continue;
    const { data } = await marketChart(id, 35).catch((e) => ({ data: null, error: e }));
    if (!data?.prices?.length) { console.log(`${id}: market_chart unavailable, outcomes left unchecked`); continue; }
    for (const e of due) {
      for (const [key, dueDate, days] of [["outcome7d", e.outcomeDue7d, 7], ["outcome30d", e.outcomeDue30d, 30]]) {
        if (dueDate > today || e[key] !== null) continue;
        const start = data.prices.find(([ts]) => new Date(ts).toISOString().slice(0, 10) >= e.date);
        const end = [...data.prices].reverse().find(([ts]) => new Date(ts).toISOString().slice(0, 10) <= dueDate);
        if (start && end) {
          e[key] = { priceAtAlert: start[1], priceAtDue: end[1], changePct: +(((end[1] - start[1]) / start[1]) * 100).toFixed(2), checkedAt: new Date().toISOString() };
          updated++;
        }
      }
    }
    await sleep(300);
  }
  if (updated) {
    fs.writeFileSync(logPath, lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
    console.log(`Outcome check: ${updated} window(s) resolved and written back to decision-log.jsonl`);
  } else console.log("Outcome check: no due windows yet (first outcomes due 7d after first scan).");
}

const mode = process.argv.includes("--backfill") ? "backfill" : "check";
(mode === "backfill" ? backfill() : check()).catch((e) => { console.error(e); process.exit(1); });
