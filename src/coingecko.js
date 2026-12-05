// CoinGecko Pro API client. Key is read from the environment (or local .env,
// loaded by scan.js) and NEVER printed or logged. Every call records its
// endpoint + fetched_at so each number in the output is traceable.
import { CG_BASE } from "./config.js";

export function cgKey() {
  const k = process.env.COINGECKO_PRO_API_KEY;
  if (!k) throw new Error("COINGECKO_PRO_API_KEY is not set (see .env.example)");
  return k;
}

export async function cgGet(path) {
  const url = `${CG_BASE}${path}`;
  const res = await fetch(url, {
    headers: { "x-cg-pro-api-key": cgKey(), accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  const fetchedAt = new Date().toISOString();
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error(`CoinGecko ${path} -> HTTP ${res.status}: ${body}`);
  }
  return { data: await res.json(), endpoint: `GET ${CG_BASE}${path}`, fetchedAt };
}

// One batched call for the whole watchlist: price, mcap, supply, 7d/30d change.
export async function markets(ids) {
  const qs = new URLSearchParams({
    vs_currency: "usd",
    ids: ids.join(","),
    order: "market_cap_desc",
    per_page: "50",
    page: "1",
    price_change_percentage: "7d,30d",
  });
  return cgGet(`/coins/markets?${qs}`);
}

// Onchain top holders (Analyst plan). Returns { holders: [{rank,address,amount,percentage,value}], ... }
// or { error } — never throws for a single token, so one bad token cannot kill the scan.
export async function topHolders(mint, n = 10) {
  try {
    const { data, endpoint, fetchedAt } = await cgGet(
      `/onchain/networks/solana/tokens/${mint}/top_holders?holders=${n}`
    );
    const holders = (data?.data?.attributes?.holders || []).map((h) => ({
      rank: h.rank,
      address: h.address,
      amount: Number(h.amount),
      percentage: Number(h.percentage),
      valueUsd: Number(h.value),
    }));
    return { holders, endpoint, fetchedAt, updatedAt: data?.data?.attributes?.last_updated_at || null };
  } catch (e) {
    return { holders: [], endpoint: `GET ${CG_BASE}/onchain/networks/solana/tokens/${mint}/top_holders`, fetchedAt: new Date().toISOString(), error: String(e.message || e).slice(0, 200) };
  }
}

// Daily closes for outcome tracking (price history, no key needed beyond the same client).
export async function marketChart(id, days = 31) {
  return cgGet(`/coins/${id}/market_chart?vs_currency=usd&days=${days}&interval=daily`);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
