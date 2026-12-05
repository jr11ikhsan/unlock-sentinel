// Solana RPC client (public mainnet-beta). The public endpoint rate-limits
// aggressively (HTTP 429 seen live 2026-12-06 on getTokenLargestAccounts),
// so every call retries with exponential backoff and then degrades honestly:
// the scan records "rpc_unavailable" and uses CoinGecko onchain data alone,
// with the conflict shown instead of a score.
import { RPC_URL } from "./config.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function rpc(method, params, tries = 3) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(RPC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: i + 1, method, params }),
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429) {
        lastErr = new Error("HTTP 429 Too Many Requests");
        await sleep(800 * 2 ** i);
        continue;
      }
      const j = await res.json();
      if (j.error) throw new Error(`RPC ${method}: ${j.error.message || JSON.stringify(j.error).slice(0, 150)}`);
      return { result: j.result, endpoint: `POST ${RPC_URL} ${method}`, fetchedAt: new Date().toISOString() };
    } catch (e) {
      lastErr = e;
      await sleep(600 * 2 ** i);
    }
  }
  return { result: null, endpoint: `POST ${RPC_URL} ${method}`, fetchedAt: new Date().toISOString(), error: String(lastErr?.message || lastErr).slice(0, 200) };
}

export async function tokenSupply(mint) {
  const r = await rpc("getTokenSupply", [mint]);
  if (!r.result) return { ...r, uiAmount: null };
  return { ...r, uiAmount: r.result.value.uiAmount, decimals: r.result.value.decimals };
}

export async function largestAccounts(mint, n = 10) {
  const r = await rpc("getTokenLargestAccounts", [mint, { commitment: "confirmed" }]);
  if (!r.result) return { ...r, accounts: [] };
  return {
    ...r,
    accounts: (r.result.value || []).slice(0, n).map((a) => ({
      address: a.address,
      uiAmount: a.uiAmount,
      amount: Number(a.amount),
      decimals: a.decimals,
    })),
  };
}
