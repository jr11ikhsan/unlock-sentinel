# Submit checklist — Superteam Earn, Long Tail AI Agents track

**Do NOT submit before:** the demo video is uploaded (≤3 min, public link)
and the Pages site is verified live. Target submit: **14 Dec 2026**
(before the 15 Dec window close; avoids clashing with the coordinator's
same-day submission). Build window: 1–15 Dec 2026. Results: 22 Dec 2026.

## What to submit (from the official listing)

- **Listing:** https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/
- **Track:** AI Agents (one project, one track — this project is AI Agents only)
- **Live app / demo:** https://jr11ikhsan.github.io/unlock-sentinel/
  (static snapshot; if the judges prefer the agent itself, the repo link below)
- **Public repo:** https://github.com/jr11ikhsan/unlock-sentinel
- **Demo video (≤3 min):** YouTube "Ichan Jr" @IchanJr-o4x — record from
  [`VIDEO-SCRIPT.md`](VIDEO-SCRIPT.md), upload as Public or Unlisted
  (must be openable by anyone, no sign-in). Uploaded 6 Dec 2026 20:55 WIB:
  https://youtu.be/KNpQ-5cMnVc (2:35, narration in
  [`video/NARRATION.md`](video/NARRATION.md)) — link already pasted into
  [`SUBMISSION-TEXT.md`](SUBMISSION-TEXT.md).
- **README already contains:** setup steps + expected output + `.env.example`
  (no real key), "How CoinGecko API is used", "How Solana is used", 2 charts
  (`docs/charts/locked-supply.svg`, `docs/charts/top10-concentration.svg`),
  2 PNG screenshots (`docs/screenshots/`), run history, Limitations,
  [Powered by CoinGecko](https://www.coingecko.com) attribution wherever
  data is shown.
- **Account:** Superteam Earn @ArrasyaJR (already set up).

## Browser steps (live-browser agent — this cannot be done from a text fetch)

1. Open the listing URL above in the live browser, signed in as @ArrasyaJR.
   (Note 2026-12-06: a text fetch of the listing returned the site's generic
   error page — the page is a JS app; verify in the live browser that the
   listing loads and the Apply/Submit button is present before filling anything.)
2. Click **Apply** / **Submit** on the listing.
3. Fill the form with the links above (repo, live demo, video). Use the
   project name **Unlock Sentinel** and the one-line description:
   "For Solana holders and treasuries: a daily agent that flags which of 12
   large Solana tokens faces unlock/treasury sell pressure in the next 30
   days — with every number linked to its source."
4. Confirm the track selected is **AI Agents** and that no other track is
   selected (one project, one track).
5. Submit. Save/screenshot the confirmation (submission ID / confirmation
   screen) and record it in `~/workspace/reset-hackathon-makefun/work-exec/b6-long-tail.md`.
6. Do NOT paste the CoinGecko API key anywhere in the form. Do NOT submit
   RugScout, and do NOT copy the "Accountable Scout" framing.

## Open items before submit

- [x] Demo video recorded (2:35, `video/unlock-sentinel-demo.mp4`,
  narration in `video/NARRATION.md`) — 6 Dec 2026. Slides rendered from the
  real scan data (live screen capture was blocked in the build VM); re-record
  against the live site if a true screen capture is preferred.
- [x] Demo video uploaded to YouTube (Ichan Jr) — https://youtu.be/KNpQ-5cMnVc,
  link pasted into SUBMISSION-TEXT.md (6 Dec 2026 20:55 WIB).
- [x] Pages site verified live (HTTP 200, 2026-12-06 scan) — 6 Dec 2026;
  re-verify after the 7 Dec fixes push.
- [x] Second daily scan run done (scan 2026-12-06: first measured unlock pace
  — JTO 2.02%, HNT 2.83% of circ/30d — + first holder-movement data)
- [x] Third daily scan run done (scan 2026-12-07: SOL flipped WATCH →
  ELEVATED, pace 3.53%; 36 decision-log entries)
- [x] PNG screenshots of the live site added to the README
  (`docs/screenshots/scan-table-2026-12-07.png`,
  `docs/screenshots/cross-check-jto-2026-12-07.png` — rendered from the
  live site's real scan data; headless screen capture blocked in build VM)
- [x] Research fixes applied 2026-12-07 (see
  `PERBAIKAN-JUARA-2026-12-07.md`): INFERRED labelling, backtested vs live
  log split, secret sweep, link verification, "Powered by CoinGecko",
  decisions, run history, Limitations, `npm run demo` no-key judge path.
