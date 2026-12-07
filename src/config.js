// Unlock Sentinel — watchlist of ESTABLISHED Solana tokens (not new pools).
// Every CoinGecko id + Solana mint was verified firsthand on 2026-12-06
// against CoinGecko `detail_platforms` (GET /coins/{id}).
// NOTE: id "jupiter" is a DIFFERENT token (Jupiter Project, ETH/BSC, rank 5112).
// The real Jupiter (Solana) id is "jupiter-exchange-solana".
export const WATCHLIST = [
  { id: "solana",                  symbol: "SOL",   name: "Solana",  mint: null,                                             note: "Native SOL — no token mint; supply-only, no holder data." },
  { id: "jupiter-exchange-solana", symbol: "JUP",   name: "Jupiter", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", note: "Largest Solana DEX aggregator." },
  { id: "pyth-network",           symbol: "PYTH",  name: "Pyth",    mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", note: "Oracle network." },
  { id: "raydium",                symbol: "RAY",   name: "Raydium", mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", note: "AMM / DEX." },
  { id: "kamino",                 symbol: "KMNO",  name: "Kamino",  mint: "KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS", note: "Lending / liquidity." },
  { id: "jito-governance-token",  symbol: "JTO",   name: "Jito",    mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL", note: "MEV / liquid staking." },
  { id: "orca",                   symbol: "ORCA",  name: "Orca",    mint: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE", note: "AMM / DEX." },
  { id: "drift-protocol",         symbol: "DRIFT", name: "Drift",   mint: "DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7", note: "Perps / derivatives." },
  { id: "marinade",               symbol: "MNDE",  name: "Marinade",mint: "MNDEFzGvMt87ueuHvVU9VcTqsAP5b3fTGPsHuuPA5ey", note: "Liquid staking." },
  { id: "helium",                 symbol: "HNT",   name: "Helium",  mint: "hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux", note: "DePIN wireless." },
  { id: "bonk",                   symbol: "BONK",  name: "BONK",    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", note: "Memecoin, established." },
  { id: "dogwifcoin",             symbol: "WIF",   name: "dogwifhat",mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", note: "Memecoin, established." },
];

// Alert rule (deterministic, no ML, no invented calendar — see README "Honest limits").
// lockedPct = (maxSupply - circulating) / maxSupply, else (total - circulating) / total.
// pace = measured day-over-day change in circulating supply (tokens/day), from our own state.
// projectedUnlock(days) = pace * days (only when >= 2 scans exist; otherwise "unknown").
//   HIGH     if (lockedPct >= 0.50 AND top10Pct >= 0.40) OR projected30dPctOfCirc >= 5%
//   ELEVATED if lockedPct >= 0.30 OR top10Pct >= 0.40 OR projected30dPctOfCirc >= 2%
//   WATCH    otherwise. MOVING is a separate flag: any top-10 holder balance changed vs prior scan.
export const THRESHOLDS = { highLocked: 0.50, highTop10: 0.40, elevLocked: 0.30, highProj30: 0.05, elevProj30: 0.02 };
// Decision rule (deterministic, derived from the alert level + measured pace).
// The agent DECIDES, it does not just report. Decisions are computed by
// Unlock Sentinel — they are NOT CoinGecko fields.
//   HIGH     -> "TRIM / HEDGE" — review before adding; do not chase into the window.
//   ELEVATED -> "HOLD + WATCH" — hold; trim if the measured pace keeps rising.
//   WATCH    -> "HOLD" — no action.
export function decisionFor(level, proj30PctOfCirc) {
  if (level === "HIGH") return { action: "TRIM / HEDGE", reason: "Review before adding; do not chase into the window." };
  if (level === "ELEVATED") return { action: "HOLD + WATCH", reason: proj30PctOfCirc !== null && proj30PctOfCirc >= THRESHOLDS.elevProj30 ? "Hold; trim if the measured unlock pace keeps rising." : "Hold; watch top-10 holder movement." };
  return { action: "HOLD", reason: "No threshold crossed — no action." };
}
// Trace links: every number on the demo site links back to its source.
export const cgCoinUrl = (id) => `https://www.coingecko.com/en/coins/${id}`;
export const solscanUrl = (mint) => `https://solscan.io/token/${mint}`;
export const CG_BASE = "https://pro-api.coingecko.com/api/v3";
export const RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
