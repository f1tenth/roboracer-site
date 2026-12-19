"""QA for a roundup post (a post with `collection`) and its member posts,
on a fixture: public/ is never touched. Playwright answers posts.json with
the real file plus a roundup and 14 members cloned from the aurorus entry.

Usage: python3 collection_fixture.py [base] [--real <slug>]
  base     dev server, default http://127.0.0.1:4185
  --real   also capture the real roundup with that slug (no fixture)

Writes PNG viewport captures next to this file and results.json to the
folder named by QA_OUT (default: this folder).
"""

import copy
import io
import json
import os
import sys
from pathlib import Path

from axe_playwright_python.sync_playwright import Axe
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = Path(os.environ.get("QA_OUT", HERE))
args = [a for a in sys.argv[1:]]
REAL = None
if "--real" in args:
    i = args.index("--real")
    REAL = args[i + 1]
    del args[i : i + 2]
BASE = args[0] if args else "http://127.0.0.1:4185"

POSTS = json.loads((ROOT / "public/data/posts.json").read_text())
NEWS = json.loads((ROOT / "public/data/news.json").read_text())
AURORUS = next(p for p in POSTS["posts"] if p["slug"] == "aurorus")

# Covers borrowed from the news cards (site media of mixed shapes).
COVERS = [
    {"src": i["image"]["src"], "width": i["image"]["width"], "height": i["image"]["height"], "alt": i["image"].get("alt") or "A picture"}
    for i in NEWS["items"]
    if i.get("image") and str(i["image"].get("src", "")).startswith("/media/")
][:14]

TITLES = [
    "Racing line",
    "How we tuned pure pursuit on a car that would not drive straight",
    "What fourteen weeks of building, crashing, rebuilding and finally racing a small autonomous car taught our team about robotics",
    "Follow the gap, then follow the leader",
    "Our MPC was too slow, so we made it smaller",
    "Notes from the pit lane",
    "A particle filter that finally converged",
    "From simulation to the real track in three days",
    "Overtaking without hitting anyone",
    "The race we almost did not start",
    "Lap times, logs and a broken servo",
    "Why our car drove backwards for a week",
    "Tuning MPPI on a cold floor",
    "Fourteen laps, one crash, zero regrets",
]
ONE = "Fixture blurb in one sentence about what the team built."
TWO = "Fixture blurb in two sentences about what the team built. The second sentence says how the race went."

MEMBERS = []
for n in range(1, 15):
    m = copy.deepcopy(AURORUS)
    m["slug"] = f"fixture-team-{n:02d}"
    m["label"] = "Guest post"
    m["title"] = TITLES[n - 1]
    m["title_accent"] = None
    m["author"] = {"name": f"Fixture Author {n}", "role": "Student", "affiliation": "Fixture University"}
    m["body"] = "posts/aurorus.md"
    m["cover"] = None if n == 5 else COVERS[(n - 1) % len(COVERS)]
    MEMBERS.append(m)

LISTED = [{"slug": m["slug"], "kicker": f"Team {i + 1}", "blurb": ONE if i % 2 == 0 else TWO} for i, m in enumerate(MEMBERS)]
# A slug the collection lists that posts.json does not hold (still to come).
LISTED.insert(7, {"slug": "fixture-team-missing", "kicker": "Team 99", "blurb": ONE})

ROUNDUP = copy.deepcopy(AURORUS)
ROUNDUP.update(
    {
        "slug": "fixture-roundup",
        "label": "Class roundup",
        "title": "Fixture roundup: every team of the class",
        "title_accent": None,
        "author": {"name": "Fixture Editor", "role": "Teaching assistant", "affiliation": "Fixture University"},
        "body": "posts/fixture-roundup.md",
        "facts": [],
        "cta": None,
        "credit": None,
        "media": {},
        "cover": COVERS[0],
        "collection": {
            "name": "ESE 6150 final race",
            "eyebrow": "ESE 6150, Fall 2026",
            "heading": "Fourteen teams, one race",
            "lead": "Fixture lead: one sentence under the heading.",
            "posts": LISTED,
        },
    }
)
ROUNDUP_MD = (
    "Fixture intro paragraph one. This is where the roundup's short text goes, before the cards.\n\n"
    "Fixture intro paragraph two, a second short paragraph.\n"
)

FIXTURE = {"updated": POSTS.get("updated"), "posts": POSTS["posts"] + [ROUNDUP] + MEMBERS}

results: dict = {"checks": [], "console": [], "console_ignored": [], "axe": {}}


def check(name: str, ok: bool, detail: str = "") -> None:
    results["checks"].append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))


def shot(page, name: str) -> None:
    raw = page.screenshot()
    path = OUT / name
    img = Image.open(io.BytesIO(raw))
    data = raw
    if len(raw) > 380_000:
        buf = io.BytesIO()
        img.convert("RGB").quantize(colors=192, method=Image.Quantize.MEDIANCUT).save(buf, "PNG", optimize=True)
        data = buf.getvalue()
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)
    print(f"  shot {name} {len(data) // 1024} KB")


def settle(page, ms: int = 900) -> None:
    page.mouse.wheel(0, 1)
    page.wait_for_timeout(ms)


def scroll_to(page, selector: str, offset: int = 0) -> None:
    page.evaluate(
        "([s, o]) => { const el = document.querySelector(s); const y = el.getBoundingClientRect().top + window.scrollY - o; window.scrollTo(0, y); }",
        [selector, offset],
    )
    settle(page)


def route_fixture(ctx) -> None:
    ctx.route("**/data/posts.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(FIXTURE)))
    ctx.route("**/data/posts/fixture-roundup.md", lambda r: r.fulfill(status=200, content_type="text/markdown", body=ROUNDUP_MD))


# Not ours: the class leaderboard iframe asks for its archive index (404 on
# the dev server) and probes WebGPU.
KNOWN_404 = ("/data/archive/index.json",)
KNOWN_WARN = ("No available adapters.",)


def watch_console(page, label: str) -> None:
    bad404 = []

    def on_response(r):
        if r.status >= 400 and not r.url.split("?")[0].endswith(KNOWN_404):
            bad404.append(r.url)

    def on_console(m):
        if m.type not in ("error", "warning"):
            return
        if m.text.startswith("Failed to load resource") and not bad404:
            results["console_ignored"].append(f"{label} {m.type}: {m.text}")
            return
        if m.text in KNOWN_WARN:
            results["console_ignored"].append(f"{label} {m.type}: {m.text}")
            return
        results["console"].append(f"{label} {m.type}: {m.text} {m.location.get('url', '')} {bad404[:3]}")

    page.on("response", on_response)
    page.on("console", on_console)
    page.on("pageerror", lambda e: results["console"].append(f"{label} pageerror: {e}"))


def overflow(page, label: str) -> None:
    sw, iw = page.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
    check(f"{label}: no horizontal overflow", sw <= iw, f"scrollWidth {sw}, innerWidth {iw}")


def axe(page, label: str) -> None:
    res = Axe().run(page).response
    bad = [v for v in res["violations"] if v.get("impact") in ("serious", "critical")]
    results["axe"][label] = [{"id": v["id"], "impact": v["impact"], "n": len(v["nodes"]), "targets": [n.get("target") for n in v["nodes"]][:5]} for v in res["violations"]]
    check(f"axe {label}: no serious or critical", not bad, "; ".join(f'{v["id"]}({v["impact"]}) x{len(v["nodes"])}' for v in res["violations"]) or "none")


def open_page(ctx, path: str, label: str):
    page = ctx.new_page()
    watch_console(page, label)
    page.goto(f"{BASE}{path}", wait_until="networkidle")
    page.wait_for_selector("#post-title", timeout=15000)
    page.wait_for_timeout(1200)
    page.mouse.move(2, 2)
    return page


STRIP = "#posts-strip"

ROWS_JS = """() => {
  const s = document.getElementById('posts-strip');
  if (!s) return [];
  return [...s.querySelectorAll(':scope > .rr-marquee')].map(m => {
    const r = m.getBoundingClientRect();
    return {
      label: m.getAttribute('aria-label'), role: m.getAttribute('role'),
      kickers: [...m.querySelectorAll('.rr-marquee-track:not([aria-hidden]) > article')].map(a => a.querySelector('p').textContent.trim()),
      dir: getComputedStyle(m.querySelector('.rr-marquee-track')).animationDirection,
      top: r.top, bottom: r.bottom,
    };
  });
}"""
# Each row's first original card, left edge, and half its track (one loop).
POS_JS = """() => [...document.querySelectorAll('#posts-strip > .rr-marquee')].map(m => {
  const t = m.querySelector('.rr-marquee-track');
  return [t.querySelector(':scope > article').getBoundingClientRect().left, t.offsetWidth / 2];
})"""


def moved(a, b):
    """Per row: how far the cards went from a to b (px, + is right), across a loop wrap."""
    out = []
    for (x0, half), (x1, _) in zip(a, b):
        d = x1 - x0
        if d > half / 2:
            d -= half
        elif d < -half / 2:
            d += half
        out.append(round(d, 1))
    return out


def drift(page, ms: int):
    a = page.evaluate(POS_JS)
    page.wait_for_timeout(ms)
    return moved(a, page.evaluate(POS_JS))


def away(page):
    """A point on the page outside the strip, for the mouse."""
    return page.evaluate(
        """() => { const r = (document.getElementById('posts-strip') || document.querySelector('#posts ul[aria-label]').parentElement).getBoundingClientRect();
          const pts = [[720, r.top - 24], [720, r.bottom + 24], [720, 4]];
          for (const [x, y] of pts) { if (y < 0 || y > innerHeight) continue;
            const el = document.elementFromPoint(x, y); if (el && !el.closest('#posts-strip, #posts ul[aria-label]')) return [x, y]; }
          return [2, 2]; }"""
    )


def show_rows(page) -> None:
    """Scroll so both rows show as much as fits under the nav."""
    page.evaluate(
        """() => { const s = document.getElementById('posts-strip') || document.querySelector('#posts ul[aria-label]').parentElement;
          const nav = parseFloat(getComputedStyle(document.getElementById('posts')).scrollMarginTop) || 0;
          const r = s.getBoundingClientRect(); const room = innerHeight - nav;
          const y = r.top + scrollY - nav - Math.max(0, (room - r.height) / 2);
          window.scrollTo(0, y); }"""
    )
    settle(page)
    page.mouse.move(*away(page))


def rows_checks(page, label: str) -> None:
    """Two rows: order, direction, speed, and hover on either holding both."""
    show_rows(page)
    rows = page.evaluate(ROWS_JS)
    results.setdefault("rows", {})[label] = rows
    k = [r["kickers"] for r in rows]
    check(f"{label}: two .rr-marquee rows in #posts-strip", len(rows) == 2, str(len(rows)))
    if len(rows) != 2:
        return
    check(f"{label}: row 1 reads Team 1 .. Team 7", k[0] == [f"Team {i}" for i in range(1, 8)], ", ".join(k[0]))
    check(f"{label}: row 2 reads Team 8 .. Team 14", k[1] == [f"Team {i}" for i in range(8, 15)], ", ".join(k[1]))
    check(f"{label}: rows are labeled groups", [r["role"] for r in rows] == ["group", "group"] and rows[0]["label"] != rows[1]["label"], " | ".join(r["label"] for r in rows))
    check(f"{label}: directions normal, reverse", [r["dir"] for r in rows] == ["normal", "reverse"], str([r["dir"] for r in rows]))
    gaps = page.evaluate(
        """() => { const ms = [...document.querySelectorAll('#posts-strip > .rr-marquee')];
          const a = [...ms[0].querySelectorAll('.rr-marquee-track:not([aria-hidden]) > article')];
          const b = ms[1].querySelector('.rr-marquee-track > article');
          return [a[1].getBoundingClientRect().left - a[0].getBoundingClientRect().right, b.getBoundingClientRect().top - a[0].getBoundingClientRect().bottom]; }"""
    )
    check(f"{label}: space between the rows = the cards' gap", abs(gaps[0] - gaps[1]) < 1, f"horizontal {gaps[0]:.1f} px, vertical {gaps[1]:.1f} px")
    d = drift(page, 2000)
    same = abs(abs(d[0]) - abs(d[1])) / max(abs(d[0]), abs(d[1]), 1e-6)
    check(f"{label}: over 2 s row 1 moves left, row 2 right, same speed within 10%", d[0] < -5 and d[1] > 5 and same <= 0.10, f"row 1 {d[0]} px, row 2 {d[1]} px, differ {same:.1%}")
    for i, r in enumerate(rows):
        y = max(r["top"], 0) + (min(r["bottom"], page.viewport_size["height"]) - max(r["top"], 0)) / 2
        page.mouse.move(page.viewport_size["width"] / 2, y)
        page.wait_for_timeout(300)
        held = drift(page, 1000)
        page.mouse.move(*away(page))
        page.wait_for_timeout(200)
        free = drift(page, 1000)
        check(f"{label}: hover row {i + 1} holds both rows, leaving frees both", all(abs(x) < 0.5 for x in held) and all(abs(x) > 5 for x in free), f"held {held} px/1 s, free {free} px/1 s")


def reduced_rows(page, label: str) -> None:
    """Reduced motion: two still rows the reader scrolls sideways."""
    info = page.evaluate(
        """() => { const sec = document.getElementById('posts'); const us = [...sec.querySelectorAll('ul[aria-label]')];
          const anims = document.getAnimations().filter(a => sec.contains(a.effect?.target)).length;
          const scroll = us.map(u => { const b = u.scrollLeft; u.scrollLeft = 300; const m = u.scrollLeft; u.scrollLeft = b; return [u.scrollWidth > u.clientWidth, Math.round(m)]; });
          const a = us.map(u => u.querySelector('article'));
          return { n: us.length, labels: us.map(u => u.getAttribute('aria-label')), first: a.map(x => x.querySelector('p').textContent.trim()),
            counts: us.map(u => u.querySelectorAll(':scope > li').length), scroll, snap: us.map(u => getComputedStyle(u).scrollSnapType),
            marquees: sec.querySelectorAll('.rr-marquee').length, anims,
            vgap: us.length > 1 ? a[1].getBoundingClientRect().top - a[0].getBoundingClientRect().bottom : null,
            hgap: us[0].querySelectorAll('article')[1].getBoundingClientRect().left - a[0].getBoundingClientRect().right }; }"""
    )
    results.setdefault("rows", {})[label] = info
    check(f"{label}: two still rows, 7 + 7", info["n"] == 2 and info["counts"] == [7, 7] and info["marquees"] == 0, f"{info['n']} rows {info['counts']}, {info['marquees']} marquees")
    check(f"{label}: no animation in the section", info["anims"] == 0, str(info["anims"]))
    check(f"{label}: each row scrolls sideways and snaps", all(o and m > 0 for o, m in info["scroll"]) and all("mandatory" in x for x in info["snap"]), f"{info['scroll']} {info['snap']}")
    check(f"{label}: first cards Team 1 and Team 8", info["first"] == ["Team 1", "Team 8"], str(info["first"]))
    check(f"{label}: rows labeled apart", len(set(info["labels"])) == 2, " | ".join(info["labels"]))
    check(f"{label}: space between the rows = the cards' gap", info["vgap"] is not None and abs(info["vgap"] - info["hgap"]) < 1, f"horizontal {info['hgap']:.1f} px, vertical {info['vgap']}")


def axe_section(page, label: str) -> None:
    res = Axe().run(page, context="#posts").response
    results["axe"][label + " section"] = [{"id": v["id"], "impact": v["impact"], "n": len(v["nodes"])} for v in res["violations"]]
    check(f"axe {label}: #posts, zero violations", not res["violations"], "; ".join(f'{v["id"]}({v["impact"]}) x{len(v["nodes"])}' for v in res["violations"]) or "none")


def pause_checks(page, label: str) -> None:
    """The header's Pause control holds both rows and lets both go."""
    show_rows(page)
    btn = page.locator("#posts button[aria-controls='posts-strip']")
    vis = btn.is_visible()
    check(f"{label}: Pause control shows", vis, "")
    if not vis:
        return
    before = drift(page, 1000)
    btn.tap()
    page.wait_for_timeout(200)
    held = drift(page, 1000)
    txt = btn.text_content().strip()
    btn.tap()
    page.wait_for_timeout(200)
    free = drift(page, 1000)
    check(
        f"{label}: Pause holds both rows, Play frees both",
        all(abs(x) > 5 for x in before) and all(abs(x) < 0.5 for x in held) and all(abs(x) > 5 for x in free) and txt == "Play",
        f"moving {before}, paused ({txt}) {held}, again {free} px/1 s",
    )


def roundup_checks(page, width: int, moving: bool) -> None:
    label = f"roundup {width}{'' if moving else ' reduced'}"
    overflow(page, label)
    info = page.evaluate(
        """() => {
          const sec = document.getElementById('posts');
          const h2 = sec?.querySelector('h2');
          const strip = document.getElementById('posts-strip');
          const row = sec?.querySelector('ul[aria-label]');
          const originals = strip ? [...strip.querySelectorAll('.rr-marquee-track:not([aria-hidden]) > article')] : [...sec.querySelectorAll('ul[aria-label] article')];
          const heights = originals.map(a => Math.round(a.getBoundingClientRect().height));
          const pics = originals.map(a => Math.round(a.querySelector('a[aria-hidden]')?.getBoundingClientRect().height ?? -1));
          const idx = sec?.querySelectorAll('ol[aria-labelledby="posts-index"] > li') ?? [];
          const label = document.getElementById('posts-index')?.textContent;
          const order = [...idx].map(li => li.querySelector('a')?.getAttribute('href'));
          const ms = strip ? [...strip.querySelectorAll(':scope > .rr-marquee')] : [];
          const h1s = document.querySelectorAll('h1').length;
          const secs = [...document.querySelectorAll('article > section')];
          const between = [secs.indexOf(sec), secs[secs.indexOf(sec) + 1]?.getAttribute('aria-labelledby')];
          return {
            heading: h2?.textContent, eyebrow: sec?.querySelector('header p')?.textContent,
            moving: !!strip, rowStatic: !!row, cards: originals.length, heights, pics, label, indexCount: idx.length, order,
            perRow: (strip ? ms : [...sec.querySelectorAll('ul[aria-label]')]).map(g => [...new Set([...g.querySelectorAll(strip ? '.rr-marquee-track:not([aria-hidden]) > article' : 'article')].map(a => Math.round(a.getBoundingClientRect().height)))]),
            durs: ms.map(m => [m.style.getPropertyValue('--rr-marquee-duration'), m.style.getPropertyValue('--rr-marquee-duration-md'), m.querySelectorAll('.rr-marquee-track:not([aria-hidden]) > article').length]),
            staticRows: sec.querySelectorAll('ul[aria-label]').length,
            h1s, between,
            cloneTabbable: strip ? [...strip.querySelectorAll('.rr-marquee-clone a, .rr-marquee-track[aria-hidden] a')].filter(a => a.tabIndex !== -1).length : 0,
            cloneLinks: strip ? strip.querySelectorAll('.rr-marquee-clone a, .rr-marquee-track[aria-hidden] a').length : 0,
            noCoverTile: [...originals].some(a => !a.querySelector('img') && a.querySelector('a[aria-hidden] span')?.textContent === 'Team 5'),
          };
        }"""
    )
    results.setdefault("info", {})[label] = info
    check(f"{label}: strip mode", info["moving"] == moving and info["rowStatic"] == (not moving), f"moving={info['moving']} static={info['rowStatic']}")
    check(f"{label}: 14 cards (missing slug skipped)", info["cards"] == 14, str(info["cards"]))
    check(f"{label}: cards one height in each row", all(len(h) == 1 for h in info["perRow"]), str(info["perRow"]))
    check(f"{label}: picture line even (no-cover tile 16:10)", len(set(info["pics"])) == 1 and info["noCoverTile"], f"{sorted(set(info['pics']))} tile={info['noCoverTile']}")
    check(f"{label}: index complete and in order", info["indexCount"] == 14 and info["order"] == [f"/news/fixture-team-{n:02d}" for n in range(1, 15)], f"{info['indexCount']} rows")
    check(f"{label}: index label", info["label"] == "All 14 posts", repr(info["label"]))
    check(f"{label}: two rows of 7", (len(info["durs"]) if moving else info["staticRows"]) == 2, f"{len(info['durs'])} marquees, {info['staticRows']} static rows")
    check(f"{label}: one h1", info["h1s"] == 1, str(info["h1s"]))
    check(f"{label}: section sits after the body, before Written by", info["between"] == [2, "post-author"], str(info["between"]))
    if moving:
        ok = all(abs(float(d.rstrip("s")) - k * 70 / 12) < 0.01 and abs(float(dm.rstrip("s")) - k * 110 / 12) < 0.01 for d, dm, k in info["durs"])
        check(f"{label}: durations keep the community speed (cards x 70/12 s, x 110/12 s from md)", ok and len(info["durs"]) == 2, str(info["durs"]))
        check(f"{label}: clones out of the tab order", info["cloneLinks"] > 0 and info["cloneTabbable"] == 0, f"{info['cloneLinks']} clone links, {info['cloneTabbable']} tabbable")


def keyboard(page, want=None, label: str = "keyboard") -> None:
    """Tab from the top through the whole page; record every stop."""
    want = want or [f"/news/fixture-team-{n:02d}" for n in range(1, 15)]
    page.evaluate("() => { window.scrollTo(0, 0); document.activeElement?.blur(); }")
    page.mouse.move(2, 2)
    settle(page, 400)
    stops = []
    strip_paused = []
    strip_visible = []
    for _ in range(300):
        page.keyboard.press("Tab")
        st = page.evaluate(
            """() => {
              const a = document.activeElement;
              if (!a || a === document.body) return null;
              const strip = document.getElementById('posts-strip');
              const inStrip = !!strip && strip.contains(a);
              return {
                tag: a.tagName, href: a.getAttribute('href'), text: (a.textContent || '').trim().slice(0, 40),
                inStrip, inClone: !!a.closest('.rr-marquee-clone, [aria-hidden="true"]'),
                inIndex: !!a.closest('ol[aria-labelledby="posts-index"]'),
                footer: !!a.closest('footer'),
              };
            }"""
        )
        if st is None:
            break
        if st["inStrip"]:
            page.wait_for_timeout(250)
            ps, vis, kick = page.evaluate(
                """() => {
                  const a = document.activeElement;
                  const all = [...document.querySelectorAll('#posts-strip .rr-marquee-track')].map(t => getComputedStyle(t).animationPlayState);
                  const r = a.closest('article').getBoundingClientRect();
                  return [all.every(s => s === 'paused') ? 'paused' : all.join('/'), r.left >= -1 && r.right <= window.innerWidth + 1,
                    a.closest('article').querySelector('p').textContent.trim()];
                }"""
            )
            strip_paused.append(ps)
            strip_visible.append(vis)
            st["kicker"] = kick
        stops.append(st)
        if st["footer"]:
            break
    strip_links = [s["href"] for s in stops if s["inStrip"]]
    index_links = [s["href"] for s in stops if s["inIndex"]]
    kickers = [s.get("kicker") for s in stops if s["inStrip"]]
    check(f"{label}: each card headline once, in order", strip_links == want, f"{len(strip_links)} stops")
    if kickers:
        check(f"{label}: strip stops read Team 1 .. Team 14", kickers == [f"Team {i}" for i in range(1, 15)], ", ".join(kickers))
    check(f"{label}: no clone or hidden link focused", not any(s["inClone"] for s in stops), "")
    if strip_paused:
        check(f"{label}: a focused card holds both rows still", all(p == "paused" for p in strip_paused), ",".join(sorted(set(strip_paused))))
        miss = [k for k, v in zip(kickers, strip_visible) if not v]
        check(f"{label}: the focused card is fully in the window", all(strip_visible), f"{sum(strip_visible)}/{len(strip_visible)} in view {miss}")
    check(f"{label}: every index link reachable", index_links == want, f"{len(index_links)} stops")
    # Focus leaves the strip: it runs again.
    after = page.evaluate("() => [...document.querySelectorAll('#posts-strip .rr-marquee-track')].map(t => getComputedStyle(t).animationPlayState).join('/')")
    check(f"{label}: both rows run again once focus leaves", set(after.split("/")) == {"running"}, after)
    results.setdefault("tab_stops", {})[label] = stops


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # Roundup, motion allowed, three widths.
        for width, height in ((1440, 900), (768, 1024), (390, 844)):
            ctx = browser.new_context(viewport={"width": width, "height": height})
            route_fixture(ctx)
            page = open_page(ctx, "/news/fixture-roundup", f"roundup-{width}")
            roundup_checks(page, width, moving=True)
            scroll_to(page, "#posts", 0)
            # The section's top under the nav: the header and the strip.
            nav = page.evaluate("() => parseFloat(getComputedStyle(document.getElementById('posts')).scrollMarginTop)")
            page.evaluate("(o) => window.scrollBy(0, -o)", nav)
            settle(page)
            if width == 1440:
                shot(page, "roundup-1440-strip.png")
                rows_checks(page, "roundup 1440")
                scroll_to(page, "#posts-index", 120)
                shot(page, "roundup-1440-index.png")
                axe(page, "roundup 1440")
                keyboard(page)
            if width == 390:
                shot(page, "roundup-390-strip.png")
                axe(page, "roundup 390")
            if width == 768:
                shot(page, "roundup-768-strip.png")
            ctx.close()

        # Touch: the Pause control shows and holds the strip.
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=1)
        route_fixture(ctx)
        page = open_page(ctx, "/news/fixture-roundup", "roundup-390-touch")
        pause_checks(page, "touch 390")
        scroll_to(page, "#posts", 0)
        off = page.evaluate("() => parseFloat(getComputedStyle(document.getElementById('posts')).scrollMarginTop)")
        page.evaluate("(o) => window.scrollBy(0, -o)", off)
        settle(page)
        shot(page, "roundup-390-touch.png")
        overflow(page, "roundup 390 touch")
        ctx.close()

        # Reduced motion.
        for width, height in ((1440, 900), (390, 844)):
            ctx = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
            route_fixture(ctx)
            page = open_page(ctx, "/news/fixture-roundup", f"roundup-{width}-reduced")
            roundup_checks(page, width, moving=False)
            scroll_to(page, "#posts", 0)
            nav = page.evaluate("() => parseFloat(getComputedStyle(document.getElementById('posts')).scrollMarginTop)")
            page.evaluate("(o) => window.scrollBy(0, -o)", nav)
            settle(page)
            if width == 1440:
                shot(page, "roundup-1440-reduced.png")
                axe(page, "roundup 1440 reduced")
                reduced_rows(page, "reduced 1440")
            else:
                shot(page, "roundup-390-reduced.png")
            ctx.close()

        # A member page: breadcrumb, series strip, wrap-around, three widths.
        for width, height in ((1440, 900), (768, 1024), (390, 844)):
            ctx = browser.new_context(viewport={"width": width, "height": height})
            route_fixture(ctx)
            page = open_page(ctx, "/news/fixture-team-03", f"member-{width}")
            overflow(page, f"member {width}")
            crumbs = page.evaluate("() => [...document.querySelectorAll('nav[aria-label=Breadcrumb] li')].map(li => [li.textContent.replace('/', '').trim(), li.querySelector('a')?.getAttribute('href') ?? null])")
            check(f"member {width}: breadcrumb News / series / kicker", crumbs == [["News", "/news"], ["ESE 6150 final race", "/news/fixture-roundup"], ["Team 3", None]], str(crumbs))
            nav = page.evaluate("() => { const n = document.querySelector('nav[aria-label=\"More from ESE 6150 final race\"]'); return n ? [...n.querySelectorAll('a')].map(a => [a.getAttribute('href'), a.textContent.trim()]) : null; }")
            check(f"member {width}: series nav prev / all / next", nav is not None and [h for h, _ in nav] == ["/news/fixture-team-02", "/news/fixture-roundup#posts", "/news/fixture-team-04"], str(nav))
            order = page.evaluate("() => { const s = [...document.querySelectorAll('article > section')]; const n = document.querySelector('nav[aria-label^=\"More from\"]').closest('section'); return [s.indexOf(n), s.length, s[s.indexOf(n) + 1]?.getAttribute('aria-labelledby')]; }")
            check(f"member {width}: series strip sits before Written by", order[2] == "post-author", str(order))
            if width == 1440:
                page.evaluate("() => window.scrollTo(0, 0)")
                settle(page)
                shot(page, "member-1440-top.png")
                scroll_to(page, "nav[aria-label^='More from']", 300)
                shot(page, "member-1440-series.png")
                axe(page, "member 1440")
                # Each series link is a 2.75rem-plus target.
                # 2.75rem: 44 px where the root is 16 px (touch), less on a
                # desktop whose root follows the window (index.css).
                sizes, rem = page.evaluate("() => [[...document.querySelectorAll('nav[aria-label^=\"More from\"] a')].map(a => a.getBoundingClientRect().height), parseFloat(getComputedStyle(document.documentElement).fontSize)]")
                check("member 1440: series targets at least 2.75rem", all(s >= 2.75 * rem - 0.5 for s in sizes), f"{[round(s) for s in sizes]} px, rem {rem}")
                # "All 14 posts" lands on the roundup's section, under the nav.
                page.click("nav[aria-label^='More from'] a[href$='#posts']")
                page.wait_for_url("**/news/fixture-roundup#posts")
                page.wait_for_selector("#posts", timeout=15000)
                page.wait_for_timeout(1500)
                top = page.evaluate("() => [Math.round(document.getElementById('posts').getBoundingClientRect().top), parseFloat(getComputedStyle(document.getElementById('posts')).scrollMarginTop)]")
                check("member 1440: 'All 14 posts' lands on #posts under the nav", abs(top[0] - top[1]) <= 4, f"section top {top[0]}, nav {top[1]}")
            if width == 390:
                scroll_to(page, "nav[aria-label^='More from']", 200)
                shot(page, "member-390-series.png")
                axe(page, "member 390")
            ctx.close()

        # Wrap-around at both ends.
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        route_fixture(ctx)
        for slug, want in (("fixture-team-14", ["/news/fixture-team-13", "/news/fixture-roundup#posts", "/news/fixture-team-01"]), ("fixture-team-01", ["/news/fixture-team-14", "/news/fixture-roundup#posts", "/news/fixture-team-02"])):
            page = open_page(ctx, f"/news/{slug}", slug)
            got = page.evaluate("() => [...document.querySelectorAll('nav[aria-label^=\"More from\"] a')].map(a => a.getAttribute('href'))")
            check(f"{slug}: wraps around", got == want, str(got))
            page.close()
        # The roundup is not a member of itself; aurorus is in no series.
        page = open_page(ctx, "/news/aurorus", "aurorus")
        a = page.evaluate("() => [document.querySelectorAll('nav[aria-label^=\"More from\"]').length, document.querySelectorAll('#posts').length, [...document.querySelectorAll('nav[aria-label=Breadcrumb] li')].length]")
        check("aurorus (in the fixture file): no series, no collection, two crumbs", a == [0, 0, 2], str(a))
        ctx.close()

        if REAL:
            real = next(p for p in POSTS["posts"] if p["slug"] == REAL)
            first = real["collection"]["posts"][0]["slug"]
            have = {x["slug"] for x in POSTS["posts"]}
            want = [f"/news/{x['slug']}" for x in real["collection"]["posts"] if x["slug"] in have]
            for width, height, reduce in ((1440, 900, "no-preference"), (390, 844, "no-preference"), (1440, 900, "reduce")):
                tag = f"{width}{'-reduced' if reduce == 'reduce' else ''}"
                ctx = browser.new_context(viewport={"width": width, "height": height}, reduced_motion=reduce)
                page = open_page(ctx, f"/news/{REAL}", f"real-{tag}")
                overflow(page, f"real {REAL} {tag}")
                n = page.evaluate("() => [document.querySelectorAll('ol[aria-labelledby=\"posts-index\"] > li').length, document.getElementById('posts-index')?.textContent, [...document.querySelectorAll('#posts .rr-marquee, #posts ul[aria-label]')].map(g => [...new Set([...g.querySelectorAll('article')].filter(a => !a.closest('[aria-hidden]')).map(a => Math.round(a.getBoundingClientRect().height)))])]")
                check(f"real {REAL} {tag}: index and cards", n[0] == len(real["collection"]["posts"]) and all(len(h) == 1 for h in n[2]), f"{n[0]} rows, label {n[1]!r}, card heights per strip row {n[2]}")
                scroll_to(page, "#posts", 0)
                off = page.evaluate("() => parseFloat(getComputedStyle(document.getElementById('posts')).scrollMarginTop)")
                page.evaluate("(o) => window.scrollBy(0, -o)", off)
                settle(page, 1500)
                shot(page, f"real-roundup-{tag}-strip.png")
                if reduce == "reduce":
                    reduced_rows(page, f"real {tag}")
                    show_rows(page)
                    shot(page, "rows-strip-reduced-1440.png")
                    axe_section(page, f"real {tag}")
                else:
                    rows_checks(page, f"real {tag}")
                    show_rows(page)
                    page.wait_for_timeout(300)
                    shot(page, f"rows-strip-{width}.png")
                    keyboard(page, want, f"real keyboard {tag}")
                    axe_section(page, f"real {tag}")
                if tag == "1440":
                    scroll_to(page, "#posts-index", 120)
                    shot(page, "real-roundup-1440-index.png")
                    axe(page, f"real {REAL} 1440")
                    page.goto(f"{BASE}/news/{first}", wait_until="networkidle")
                    page.wait_for_selector("#post-title")
                    page.wait_for_timeout(1200)
                    overflow(page, f"real member {first} 1440")
                    page.evaluate("() => window.scrollTo(0, 0)")
                    settle(page)
                    shot(page, "real-member-1440-top.png")
                    scroll_to(page, "nav[aria-label^='More from']", 300)
                    shot(page, "real-member-1440-series.png")
                    axe(page, f"real member {first} 1440")
                ctx.close()
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=1)
            page = open_page(ctx, f"/news/{REAL}", "real-390-touch")
            pause_checks(page, "real touch 390")
            ctx.close()

        browser.close()

    check("console clean (errors and warnings)", not results["console"], "; ".join(results["console"][:6]))
    tmp = OUT / "results.json.tmp"
    tmp.write_text(json.dumps(results, indent=1))
    os.replace(tmp, OUT / "results.json")
    fails = [c for c in results["checks"] if not c["ok"]]
    print(f"\n{len(results['checks']) - len(fails)} passed, {len(fails)} failed")


if __name__ == "__main__":
    main()
