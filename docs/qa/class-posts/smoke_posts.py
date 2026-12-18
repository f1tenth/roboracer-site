#!/usr/bin/env python3
"""Browser smoke test of the ESE 6150 class posts and their roundup (2026-12-18).

Usage, with a dev server already running (scripts/rr.sh dev --port 4180):

    /home/cedric/.venvs/ml/bin/python3 -I docs/qa/class-posts/smoke_posts.py \
        --base http://127.0.0.1:4180 --out <folder for shots and dumps>

For each post in the roundup's collection, then the roundup itself:
  - the h1 is the post's title (posts.json);
  - no console error and no uncaught page error;
  - no failed media request (image, media, or a 4xx/5xx answer for one);
  - after a scroll through the page, every <img> in the article has loaded
    (complete with a natural width) and every <video> has a poster that loads;
  - a viewport capture of the top of the page at 1440 wide (<out>/top-<n>.png);
  - the article's text and HTML are saved (<out>/dump-<n>.txt / .html), and
    leftover Markdown in the visible text (**, \\, <!--, ##, ![, ](...) is listed.
Then /news: the roundup card is there and none of the team titles is.

A page that fails because the dev server shows a build error (the source is
being edited) is retried once after a minute, then reported as "src in flux".
Writes <out>/smoke.json and prints a summary. Exit 0 if every check passed.
"""

import argparse
import json
import os
import re
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
MEDIA_TYPES = {"image", "media"}
LEFTOVER = [("**", r"\*\*"), ("backslash", r"\\"), ("<!--", r"<!--|-->"), ("## heading", r"(^|\n)\s*#{1,6}\s"),
            ("![", r"!\["), ("](", r"\]\(")]


def norm(s):
    return re.sub(r"\s+", " ", s or "").strip()


def check_page(page, url, title, out, tag):
    res = {"url": url, "tag": tag, "problems": [], "notes": []}
    console, failed = [], []
    page.on("console", lambda m: console.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: console.append(f"pageerror: {e}"))
    page.on("requestfailed", lambda r: failed.append(f"{r.resource_type} {r.url} {r.failure}") if r.resource_type in MEDIA_TYPES else None)
    page.on("response", lambda r: failed.append(f"{r.request.resource_type} {r.url} HTTP {r.status}")
            if r.status >= 400 and r.request.resource_type in MEDIA_TYPES else None)
    page.goto(url, wait_until="networkidle", timeout=60000)
    if page.locator("vite-error-overlay").count():
        res["flux"] = True
        res["problems"].append("vite error overlay")
        return res
    h1 = page.locator("h1")
    h1_text = norm(h1.first.inner_text()) if h1.count() else ""
    res["h1"] = h1_text
    if title is not None and h1_text != norm(title):
        res["problems"].append(f"h1 is {h1_text!r}, expected {title!r}")
    page.screenshot(path=os.path.join(out, f"top-{tag}.png"))
    # scroll through so lazy pictures load
    height = page.evaluate("document.documentElement.scrollHeight")
    y = 0
    while y < height:
        page.evaluate(f"window.scrollTo(0, {y})")
        page.wait_for_timeout(250)
        y += 600
        height = page.evaluate("document.documentElement.scrollHeight")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(800)
    imgs = page.evaluate("""() => [...document.querySelectorAll('main img, article img')].map(i => ({
        src: i.currentSrc || i.src, ok: i.complete && i.naturalWidth > 0, loading: i.loading }))""")
    res["images"] = len(imgs)
    for i in imgs:
        if not i["ok"]:
            res["problems"].append(f"image not loaded: {i['src']}")
    vids = page.evaluate("""() => [...document.querySelectorAll('main video, article video')].map(v => ({
        poster: v.poster, src: (v.querySelector('source') || {}).src || v.src }))""")
    res["clips"] = len(vids)
    for v in vids:
        if not v["poster"]:
            res["problems"].append(f"clip without poster: {v['src']}")
            continue
        st = page.evaluate("async (u) => (await fetch(u, {method: 'HEAD'})).status", v["poster"])
        if st != 200:
            res["problems"].append(f"clip poster {v['poster']} answers {st}")
    for c in console:
        res["problems"].append(f"console: {c[:300]}")
    for f in dict.fromkeys(failed):
        res["problems"].append(f"failed media request: {f[:300]}")
    root = page.locator("article").first if page.locator("article").count() else page.locator("main").first
    text = root.inner_text()
    html = root.inner_html()
    with open(os.path.join(out, f"dump-{tag}.txt"), "w", encoding="utf-8") as fh:
        fh.write(text)
    with open(os.path.join(out, f"dump-{tag}.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    for name, pat in LEFTOVER:
        hits = [text[max(0, m.start() - 50): m.end() + 50].replace("\n", " / ") for m in re.finditer(pat, text)]
        if hits:
            res["notes"].append(f"visible {name} x{len(hits)}: " + " | ".join(hits[:3]))
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:4180")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    posts = json.load(open(os.path.join(ROOT, "public/data/posts.json"), encoding="utf-8"))["posts"]
    by = {p["slug"]: p for p in posts}
    roundup = by["ese-6150-fall-2026"]
    pages = [(c["kicker"], c["slug"]) for c in roundup["collection"]["posts"]] + [("Roundup", "ese-6150-fall-2026")]
    results = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        for kicker, slug in pages:
            tag = kicker.lower().replace(" ", "")
            url = f"{args.base}/news/{slug}"
            for attempt in (1, 2):
                page = ctx.new_page()
                try:
                    r = check_page(page, url, by[slug]["title"], args.out, tag)
                except Exception as e:  # noqa: BLE001
                    r = {"url": url, "tag": tag, "problems": [f"exception: {e}"[:400]], "notes": [], "flux": True}
                page.close()
                if r.get("flux") and attempt == 1:
                    time.sleep(60)
                    continue
                break
            r["kicker"], r["slug"], r["attempts"] = kicker, slug, attempt
            if r.get("flux") and r["problems"]:
                r["status"] = "src in flux"
            else:
                r["status"] = "ok" if not r["problems"] else "FAIL"
            results.append(r)
            print(f"{kicker:8} {r['status']:12} imgs={r.get('images')} clips={r.get('clips')} {'; '.join(r['problems'])[:300]}")
        # /news
        page = ctx.new_page()
        news = {"url": f"{args.base}/news", "problems": []}
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(news["url"], wait_until="networkidle", timeout=60000)
        page.screenshot(path=os.path.join(args.out, "top-news.png"))
        body = norm(page.locator("body").inner_text())
        news["roundup_card"] = norm(roundup["title"]) in body
        news["roundup_link"] = page.locator('a[href="/news/ese-6150-fall-2026"]').count()
        news["team_titles_found"] = [c["kicker"] for c in roundup["collection"]["posts"] if norm(by[c["slug"]]["title"]) in body]
        news["console_errors"] = errors
        if not news["roundup_card"] or not news["roundup_link"]:
            news["problems"].append("roundup card missing")
        if news["team_titles_found"]:
            news["problems"].append("team titles on /news: " + ", ".join(news["team_titles_found"]))
        for e in errors:
            news["problems"].append(f"console: {e[:300]}")
        print(f"/news    {'ok' if not news['problems'] else 'FAIL'} roundup_card={news['roundup_card']} links={news['roundup_link']} team_titles={news['team_titles_found']} {'; '.join(news['problems'])[:300]}")
        page.close()
        browser.close()
    with open(os.path.join(args.out, "smoke.json"), "w", encoding="utf-8") as fh:
        json.dump({"pages": results, "news": news}, fh, indent=1, ensure_ascii=False)
    bad = [r for r in results if r["status"] != "ok"] + ([news] if news["problems"] else [])
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
