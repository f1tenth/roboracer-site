"""Quick check of the roundup's bracket and leaderboard sections and /race's
MPC board (2026-12-18, cut-down pass). Run with a dev server on BASE:

    /home/cedric/.venvs/ml/bin/python3 boards_check.py [base]

Writes the viewport captures next to this file and prints one JSON line per
page. Checks: horizontal overflow, console errors and failed requests (the
board's own data/archive/index.json 404 is known), the frames and posters
load, the page scroll does not move while the frames load.
"""

import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4185"
OUT = Path(__file__).resolve().parent
KNOWN = "data/archive/index.json"


def run(pw, path, width, scheme, anchor, shot, wait_ms=7000):
    b = pw.chromium.launch(channel="chromium")
    ctx = b.new_context(viewport={"width": width, "height": 900}, color_scheme=scheme)
    p = ctx.new_page()
    errors, failed = [], []
    p.on("console", lambda m: m.type == "error" and errors.append(m.text[:160]))
    p.on("response", lambda r: r.status >= 400 and failed.append(f"{r.status} {r.url[:120]}"))
    p.goto(BASE + path, wait_until="networkidle")
    p.wait_for_selector(anchor)
    p.evaluate(f"document.querySelector('{anchor}').scrollIntoView({{block: 'start'}})")
    p.mouse.wheel(0, -60)  # a reader's scroll (the replay waits for one)
    p.wait_for_timeout(400)
    y0 = p.evaluate("scrollY")
    p.wait_for_timeout(wait_ms)
    info = p.evaluate(
        """() => ({
          y: scrollY, docW: document.documentElement.scrollWidth, iw: innerWidth,
          active: document.activeElement && document.activeElement.tagName,
          frames: [...document.querySelectorAll('iframe')].map(f => ({ title: f.title, w: f.style.width, h: f.style.height, t: f.style.transform, hidden: f.className.includes('opacity-0') })),
          posters: [...document.querySelectorAll('img[src*=leaderboard-replay]')].map(i => [i.getAttribute('src'), i.complete && i.naturalWidth > 0]),
          rows: [...document.querySelectorAll('table tbody tr')].length,
          caption: (document.querySelector('table caption') || {}).textContent || null,
        })"""
    )
    p.screenshot(path=str(OUT / shot))
    bad = [e for e in failed if KNOWN not in e]
    res = {
        "page": path, "w": width, "scheme": scheme, "shot": shot,
        "overflow": info["docW"] > info["iw"], "scroll_moved": info["y"] != y0, "y0": y0, "y": info["y"],
        "focus": info["active"], "frames": info["frames"], "posters": info["posters"],
        "rows": info["rows"], "caption": info["caption"],
        "console_errors": len(errors), "failed_requests_other_than_known": bad,
        "failed_known": [e for e in failed if KNOWN in e],
    }
    print(json.dumps(res))
    b.close()
    return res


with sync_playwright() as pw:
    R = "/news/ese-6150-fall-2026"
    run(pw, R, 1440, "light", "#bracket-title", "boards-roundup-bracket-1440.png")
    run(pw, R, 390, "light", "#bracket-title", "boards-roundup-bracket-390.png")
    run(pw, R, 1440, "dark", "#bracket-title", "boards-roundup-bracket-dark-1440.png")
    run(pw, R, 1440, "light", "#laps-title", "boards-roundup-laps-1440.png")
    run(pw, R, 390, "light", "#laps-title", "boards-roundup-laps-390.png")
    run(pw, "/race", 1440, "light", "#leaderboard", "boards-race-1440.png")
    run(pw, "/race", 390, "light", "#leaderboard", "boards-race-390.png")
