"""Capture the replay posters of the lab 7 MPC Spielberg board (manifest
RACE-LB-05/06), the RACE-LB-01/03 recipe: the board's own player at
?lab=<board>&compare=top5 in a 1040x720 window (wide) and a 440x720 window
(phone layout), 2x, its controls hidden (.rr-full, .rr-close, .rr-bar), paused,
cropped to the dialog's box. One change to the recipe: the seek slider sits at
6% of its range (1.47 s into the race), not 30%. Team 3's lap is ten seconds
faster than the next, so at 30% Follow car shows Team 3 alone; at 6% the five
cars are still bunched on the straight, as on the lab 5 posters.

    python3 capture_mpc_posters.py OUT_DIR

Writes wide.png, narrow.png and measures.json into OUT_DIR; WebP encoding is
a separate ffmpeg step (q80). Reads the public board only.
"""

import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BOARD = "lab-7-model-predictive-control-spielberg"
URL = f"https://roboracer-class.github.io/leaderboard/?lab={BOARD}&compare=top5"
HIDE = ".rr-full, .rr-close, .rr-bar { visibility: hidden !important; }"
SEEK = 60  # of 1000: 6% of the range (see above); argv[2] overrides


def capture(pw, out: Path, name: str, width: int, height: int, seek: int = SEEK) -> dict:
    browser = pw.chromium.launch()
    # Reduced motion: the player opens paused (replay.js), so the moment is the
    # seek position alone.
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=2,
        reduced_motion="reduce",
        color_scheme="light",
        user_agent="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36",
    )
    page = ctx.new_page()
    page.goto(URL, wait_until="networkidle")
    page.wait_for_selector("dialog[open] canvas", timeout=20000)
    page.wait_for_timeout(1500)
    page.add_style_tag(content=HIDE)
    page.evaluate(
        """(v) => {
          const s = document.querySelector('dialog[open] input[type=range]');
          s.value = String(v);
          s.dispatchEvent(new Event('input', { bubbles: true }));
        }""",
        seek,
    )
    # Follow car glides to the watched car; let the view land.
    page.wait_for_timeout(2500)
    info = page.evaluate(
        """() => {
          const d = document.querySelector('dialog[open]');
          const r = d.getBoundingClientRect();
          const names = [...d.querySelectorAll('.rr-standings li, .rr-standings tr')].map((e) => e.textContent.trim().replace(/\\s+/g, ' '));
          const follow = d.querySelector('.rr-follow');
          const play = d.querySelector('.rr-play');
          const seek = d.querySelector('input[type=range]');
          return {
            dialog: { x: r.x, y: r.y, w: r.width, h: r.height },
            follow: follow ? follow.getAttribute('aria-pressed') : null,
            play: play ? play.textContent.trim() : null,
            seek: seek ? seek.value : null,
            standings: names,
            title: (d.querySelector('.rr-player-title') || {}).textContent || null,
          };
        }"""
    )
    d = info["dialog"]
    page.screenshot(
        path=str(out / f"{name}.png"),
        clip={"x": d["x"], "y": d["y"], "width": d["w"], "height": d["h"]},
    )
    browser.close()
    return info


def main() -> None:
    out = Path(sys.argv[1])
    seek = int(sys.argv[2]) if len(sys.argv) > 2 else SEEK
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        res = {
            "url": URL,
            "seek": seek,
            "wide": capture(pw, out, "wide", 1040, 720, seek),
            "narrow": capture(pw, out, "narrow", 440, 720, seek),
        }
    (out / "measures.json").write_text(json.dumps(res, indent=2))
    print(json.dumps(res, indent=2))


if __name__ == "__main__":
    main()
