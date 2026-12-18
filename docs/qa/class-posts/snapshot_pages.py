"""DOM snapshot of /news, /news/aurorus and /news/write, for a before/after diff.

Usage: python3 snapshot_pages.py <outdir> [base] [--with-roundup]
--with-roundup answers news.json with one more 2026 item on top (a roundup
card), to see where the newest year's visible run ends once it lands.
Writes news-cards.html (every card's outerHTML on /news, each fold opened),
aurorus-article.html, write-ok.txt, and two viewport PNGs at 1440.
Reduced motion is emulated so Reveal leaves no mid-tween inline styles.
"""

import json
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
WITH_ROUNDUP = "--with-roundup" in sys.argv
OUT = ARGS[0]
BASE = ARGS[1] if len(ARGS) > 1 else "http://127.0.0.1:4185"
ROOT = Path(__file__).resolve().parents[3]
os.makedirs(OUT, exist_ok=True)


def save(name: str, text: str) -> None:
    tmp = os.path.join(OUT, name + ".tmp")
    with open(tmp, "w") as f:
        f.write(text)
    os.replace(tmp, os.path.join(OUT, name))


def clean(html: str) -> str:
    # React's useId values differ between loads; nothing else should.
    return re.sub(r'«[^»]*»|:r[0-9a-z]+:', "ID", html)


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    if WITH_ROUNDUP:
        news = json.loads((ROOT / "public/data/news.json").read_text())
        item = {k: v for k, v in news["items"][0].items() if k not in ("featured", "title_accent")}
        item.update({"id": "post-fixture-roundup", "date": "2026-12-18", "date_display": "Dec 18, 2026", "title": "Fixture roundup card", "link": "/news/fixture-roundup"})
        news["items"].insert(0, item)
        ctx.route("**/data/news.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(news)))
    page = ctx.new_page()
    errors: list[str] = []
    page.on("console", lambda m: errors.append(f"{page.url} {m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"{page.url} pageerror: {e}"))

    page.goto(f"{BASE}/news", wait_until="networkidle")
    page.wait_for_timeout(1200)
    page.screenshot(path=os.path.join(OUT, "news-1440-top.png"))
    # Count the newest year's visible run before the folds open.
    visible = page.evaluate(
        """() => {
          const d = document.querySelector('main details');
          const group = d ? d.parentElement : null;
          const shown = group ? group.querySelectorAll(':scope > div article, :scope > ul article, :scope > ol article').length : -1;
          const titles = [...document.querySelectorAll('main article h3, main article h4')]
            .filter(h => !h.closest('details')).map(h => h.textContent.trim());
          return { shown, titles };
        }"""
    )
    page.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)")
    page.wait_for_timeout(400)
    cards = page.evaluate("() => [...document.querySelectorAll('main article')].map(a => a.outerHTML)")
    save("news-cards.html", clean("\n".join(cards)))
    save("news-visible-titles.txt", "\n".join(visible["titles"]))

    page.goto(f"{BASE}/news/aurorus", wait_until="networkidle")
    page.wait_for_timeout(1200)
    page.screenshot(path=os.path.join(OUT, "aurorus-1440-top.png"))
    art = page.evaluate("() => document.querySelector('main article')?.outerHTML ?? ''")
    save("aurorus-article.html", clean(art))

    page.goto(f"{BASE}/news/write", wait_until="networkidle")
    page.wait_for_timeout(1500)
    h1 = page.evaluate("() => document.querySelector('h1')?.textContent ?? ''")
    save("write-ok.txt", f"h1: {h1}\n")

    save("console.txt", "\n".join(errors))
    print(f"cards: {len(cards)}; visible titles: {len(visible['titles'])}; console: {len(errors)}")
    browser.close()
