#!/usr/bin/env python3
"""Render README screenshots from the REAL scan data (scan-2026-12-07.json).

Honest rendering, same approach as the demo video: the PNGs show the live
site's real content (docs/index.html table + values), drawn from the same
scan JSON — no mocked numbers, no invented rows. The README labels them as
rendered from the live site's real files, not a screen capture (headless
screen capture is blocked in this build VM).
"""
import json, os
from decimal import Decimal, ROUND_HALF_UP
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.expanduser("~/workspace/hackathon-long-tail/unlock-sentinel")
SCAN = json.load(open(os.path.join(ROOT, "data/scan-2026-12-07.json")))
OUT = os.path.join(ROOT, "docs/screenshots")
os.makedirs(OUT, exist_ok=True)

def pct1(x):
    """One decimal, exactly like the demo site's JS Number.toFixed(1).

    JS does the float multiply first (0.2125*100 -> the double 21.25 exactly)
    and then rounds the double's exact value half-up. So: multiply in float,
    then quantize the *exact binary value* of the product with Decimal.
    (Decimal(str(...)) would give HNT top-10 as 28.2% while the site shows
    28.1%; plain Python %.1f would give PYTH locked as 21.2% vs 21.3%.)"""
    return str(Decimal(x * 100).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))

def font(sz, bold=False):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else "")
    return ImageFont.truetype(p, sz)

LEVEL_BG = {"HIGH": (192, 57, 43), "ELEVATED": (212, 136, 6), "WATCH": (91, 122, 91)}
W, PAD = 1240, 28

def wrap(draw, text, fnt, maxw):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=fnt) <= maxw:
            cur = t
        else:
            lines.append(cur); cur = w
    if cur:
        lines.append(cur)
    return lines

# ---------- Screenshot 1: the live site's main table ----------
rows = []
for t in SCAN["tokens"]:
    dec = t.get("decision") or {"action": {"HIGH": "TRIM / HEDGE", "ELEVATED": "HOLD + WATCH"}.get(t["alert"]["level"], "HOLD")}
    proj = t["unlockPace"]["projected30dPctOfCirc"]
    rc = t["rpcCrossCheck"]["supply"]["status"] if t["rpcCrossCheck"]["supply"] else (t["rpcCrossCheck"].get("rpcSupplyError") or "n/a")
    rows.append([
        t["symbol"],
        t["alert"]["level"] + (" +MOVING" if t["holders"]["moving"] else ""),
        dec["action"],
        "$%.4f" % t["priceUsd"] if t["priceUsd"] >= 0.01 else "$%.6f" % t["priceUsd"],
        f"{pct1(t['supply']['lockedPct'])}% (${t['supply']['lockedUsd']:,.0f})",
        pct1(t["holders"]["top10Pct"]) + "%" if t["holders"]["top10Pct"] is not None else "n/a",
        "%.2f%%" % (proj * 100) if proj is not None else "unknown",
        rc,
    ])
headers = ["Token", "Alert", "Decision", "Price", "Locked supply", "Top-10", "Proj. pace 30d*", "RPC"]
col_w = [80, 160, 140, 100, 300, 80, 150, 130]
col_x = [PAD]
for w in col_w:
    col_x.append(col_x[-1] + w)
row_h, head_h = 34, 30
H = PAD + 34 + 26 + 22 + 20 + 16 + head_h + len(rows) * row_h + 66
img = Image.new("RGB", (W, H), "white")
d = ImageDraw.Draw(img)
y = PAD
d.text((PAD, y), "Unlock Sentinel — Sell-pressure windows, 2026-12-07", font=font(24, True), fill=(26, 26, 26))
y += 34
d.text((PAD, y), "Latest scan: 2026-12-07 · 2026-12-07T02:09:31Z · 12 tokens · HIGH 2 · ELEVATED 9 · WATCH 1", font=font(15), fill=(85, 85, 85))
y += 26
d.text((PAD, y), "For Solana holders and treasuries — every number linked to its source (live demo: jr11ikhsan.github.io/unlock-sentinel).", font=font(14), fill=(85, 85, 85))
y += 22
d.line([(PAD, y), (W - PAD, y)], fill=(200, 200, 200), width=1)
y += 20
for i, htxt in enumerate(headers):
    d.text((col_x[i] + 4, y), htxt, font=font(13, True), fill=(26, 26, 26))
y += head_h
for ri, r in enumerate(rows):
    if ri % 2 == 0:
        d.rectangle([(PAD, y), (W - PAD, y + row_h)], fill=(245, 245, 245))
    for ci, val in enumerate(r):
        if ci == 1:
            lvl = val.split(" ")[0]
            bg = LEVEL_BG.get(lvl, (120, 120, 120))
            pill_w = max(108, int(d.textlength(val, font=font(11, True))) + 18)
            d.rounded_rectangle([(col_x[ci] + 4, y + 6), (col_x[ci] + 4 + pill_w, y + 26)], radius=9, fill=bg)
            d.text((col_x[ci] + 10, y + 8), val, font=font(11, True), fill="white")
        else:
            d.text((col_x[ci] + 4, y + 8), val, font=font(13, True) if ci == 2 else font(13), fill=(26, 26, 26))
    y += row_h
y += 8
d.text((PAD, y), "* Proj. unlock pace 30d (INFERRED) = measured day-over-day change in CoinGecko circulating supply × 30 days —", font=font(12), fill=(85, 85, 85))
y += 18
d.text((PAD, y), "  not a vesting date. CoinGecko has no unlock/vesting endpoint.  Data: CoinGecko API — Powered by CoinGecko.", font=font(12), fill=(85, 85, 85))
img.save(os.path.join(OUT, "scan-table-2026-12-07.png"))
print("saved scan-table-2026-12-07.png", img.size)

# ---------- Screenshot 2: the cross-check itself (JTO CONFLICT + JUP match) ----------
jto = next(t for t in SCAN["tokens"] if t["symbol"] == "JTO")
jup = next(t for t in SCAN["tokens"] if t["symbol"] == "JUP")
jto_cg = int(round(jto["rpcCrossCheck"]["supply"]["cgTotal"]))
jto_rpc = int(round(jto["rpcCrossCheck"]["supply"]["rpcTotal"]))
jto_diff = jto["rpcCrossCheck"]["supply"]["diffPct"]
jup_cg = int(round(jup["rpcCrossCheck"]["supply"]["cgTotal"]))
jup_rpc = int(round(jup["rpcCrossCheck"]["supply"]["rpcTotal"]))
jup_diff = jup["rpcCrossCheck"]["supply"]["diffPct"]
lines = [
    ("Unlock Sentinel — CoinGecko vs Solana RPC cross-check", 24, True, (26, 26, 26)),
    ("Same number, two independent sources, same timestamp — 2026-12-07T02:09:31Z (scan 2026-12-07).", 15, False, (85, 85, 85)),
    ("", 0, False, (0, 0, 0)),
    ("JTO — CONFLICT (the point of the cross-check)", 19, True, (192, 57, 43)),
    ("  CoinGecko total supply (GET /coins/markets):  %s" % f"{jto_cg:,}", 16, False, (26, 26, 26)),
    ("  Solana RPC getTokenSupply:                    %s  (%.2f%%)" % (f"{jto_rpc:,}", jto_diff), 16, False, (26, 26, 26)),
    ("  → The Sentinel prints CONFLICT and shows both numbers instead of picking a winner.", 16, True, (26, 26, 26)),
    ("", 0, False, (0, 0, 0)),
    ("JUP — match (control case)", 19, True, (91, 122, 91)),
    ("  CoinGecko total supply (GET /coins/markets):  %s" % f"{jup_cg:,}", 16, False, (26, 26, 26)),
    ("  Solana RPC getTokenSupply:                    %s  (diff %.2f%%)" % (f"{jup_rpc:,}", jup_diff), 16, False, (26, 26, 26)),
    ("  → match. 10 of 11 tokens matched on this scan; JTO is the one that did not.", 16, True, (26, 26, 26)),
    ("", 0, False, (0, 0, 0)),
    ("Full trace with links: jr11ikhsan.github.io/unlock-sentinel (\"Trace — JUP\" section).", 14, False, (85, 85, 85)),
    ("Data: CoinGecko API — Powered by CoinGecko. RPC: public Solana mainnet-beta.", 14, False, (85, 85, 85)),
]
H2 = PAD * 2 + sum((l[1] + 10) if l[1] else 14 for l in lines)
img2 = Image.new("RGB", (W, H2), "white")
d2 = ImageDraw.Draw(img2)
y = PAD
for text, sz, bold, color in lines:
    if not text:
        y += 14
        continue
    d2.text((PAD, y), text, font=font(sz, bold), fill=color)
    y += sz + 10
img2.save(os.path.join(OUT, "cross-check-jto-2026-12-07.png"))
print("saved cross-check-jto-2026-12-07.png", img2.size)
