# /// script
# requires-python = ">=3.10"
# dependencies = ["docutils>=0.21", "pillow>=10"]
# ///
"""Builds public/3d/car/, the Reference Car build guide, from the docs source.

The guide is written in f1tenth/f1tenth_doc, getting_started/build_car_3d. Edit it
there, not in the generated page, then run:

    uv run scripts/build-3d-car.py ../f1tenth_doc

It reads origin/main of that checkout, never its working tree. The page frame is
scripts/build-3d-car.template.html. The interactive marks are in
scripts/build-3d-car.marks.json:

- "marks", per photo: the shapes, and the words of the step they belong to. With
  [brackets] only that part is linked and the rest says which occurrence it is.
  Without "text" the mark is named under the photo. "ring": always drawn. Shapes, in
  % of the photo: e cx cy rx ry, r x y w h, p x1 y1 x2 y2 ...
- "part" and "colors": a part keeps its colour through the whole guide, so a colour is
  shared only by parts that never meet in one photo.
- "clean": photos that have circles painted in, in the docs. The page keeps its own
  copy without them in public/3d/car/img, and the value is the docs copy it matches.

The build stops when the docs change a marked phrase or one of those photos. This
page stands in for the Read the Docs one while the docs site does not update.
"""
import html
import io
import json
import re
import subprocess
import sys
from pathlib import Path

from docutils import nodes
from docutils.core import publish_doctree
from docutils.parsers.rst import Directive, directives, roles
from docutils.parsers.rst.directives.images import Figure
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/3d/car"
SRC = "getting_started/build_car_3d"
DOCS = "https://f1tenth.readthedocs.io/en/main/getting_started/build_car"
REPO = f"https://github.com/f1tenth/f1tenth_doc/blob/main/{SRC}"
MAX_BYTES = 1_500_000  # the repo's limit for a binary; larger files link to GitHub
IMG_WIDTH = 1400

# page file, section id, eyebrow
PAGES = [
    ("parts", "parts", "Before you start"),
    ("lower_level_chassis", "lower-level", "Part 1"),
    ("autonomy_elements", "autonomy", "Part 2"),
    ("upper_level_chassis", "upper-level", "Part 3"),
    ("all_together", "together", "Part 4"),
]
REFS = {
    "doc_3d_parts": "#parts",
    "doc_3d_platform_deck": "#platform-deck",
    "doc_3d_printed_parts": "#printed-parts",
    "doc_3d_lower_level": "#lower-level",
    "doc_3d_autonomy_elements": "#autonomy",
    "doc_3d_upper_level": "#upper-level",
    "doc_3d_all_together": "#together",
    "doc_build_car": f"{DOCS}/index.html",
    "doc_build_lower_level": f"{DOCS}/lower_level_chassis.html",
    "doc_build_all_together": f"{DOCS}/all_together.html",
}
REF_TITLES = {"doc_3d_platform_deck": "Platform deck", "doc_3d_printed_parts": "3D-printed parts"}
# Headings whose id the refs above point to.
HEADING_IDS = {("parts", "Platform deck"): "platform-deck", ("parts", "3D-printed parts"): "printed-parts"}
# Sections of the standard build, named in italics, that have their own anchor.
ANCHORS = {
    "Removing Traxxas Stock Components": f"{DOCS}/lower_level_chassis.html#removing-traxxas-stock-components",
    "Attaching the Standoffs": f"{DOCS}/lower_level_chassis.html#attaching-the-standoffs",
    "Connecting the Brushless Motor to the VESC": f"{DOCS}/all_together.html#connecting-the-brushless-motor-to-the-vesc",
    "Attaching the PPM Cable": f"{DOCS}/all_together.html#attaching-the-ppm-cable",
}

docs_repo = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "../f1tenth_doc").resolve()


def source(path: str) -> bytes:
    return subprocess.run(
        ["git", "-C", docs_repo, "show", f"origin/main:{SRC}/{path}"], check=True, capture_output=True
    ).stdout


def titled_role(kind):
    def role(name, rawtext, text, lineno, inliner, options=None, content=None):
        m = re.fullmatch(r"(.*?)\s*<([^>]+)>", text, re.S)
        title, target = m.groups() if m else (None, text)
        node = nodes.inline(rawtext, title or "")
        node["kind"], node["target"], node["title"] = kind, target, title
        return [node], []

    return role


class Skip(Directive):
    has_content = True
    option_spec = {k: directives.unchanged for k in ("maxdepth", "caption", "name", "hidden")}

    def run(self):
        return []


roles.register_local_role("ref", titled_role("ref"))
roles.register_local_role("download", titled_role("download"))
directives.register_directive("toctree", Skip)
directives.register_directive("figure", Figure)

images: dict[str, tuple[int, int]] = {}
spec = json.loads((ROOT / "scripts/build-3d-car.marks.json").read_text())
CLEAN, MARKS, COLORS = spec["clean"], spec["marks"], spec["colors"]
used: set[str] = set()


def picture(uri: str) -> tuple[str, int, int]:
    name = re.sub(r"\.\w+$", ".webp", Path(uri).name)
    if name not in images:
        if (stem := Path(uri).stem) in CLEAN:
            sha = subprocess.run(
                ["git", "-C", docs_repo, "rev-parse", f"origin/main:{SRC}/{uri}"], check=True, capture_output=True, text=True
            ).stdout.strip()
            if sha != CLEAN[stem]:
                raise SystemExit(f"{uri} changed in the docs: redo img/{name} without the circles, and its marks")
            images[name] = Image.open(OUT / "img" / name).size
            return f"img/{name}", *images[name]
        im = Image.open(io.BytesIO(source(uri)))
        im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
        if im.width > IMG_WIDTH:
            im = im.resize((IMG_WIDTH, round(im.height * IMG_WIDTH / im.width)), Image.LANCZOS)
        im.save(OUT / "img" / name, quality=80, method=6)
        images[name] = im.size
    return f"img/{name}", *images[name]


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def external(url: str, label: str) -> str:
    return f'<a href="{esc(url)}" target="_blank" rel="noopener noreferrer">{label}</a>'


def inline(node) -> str:
    out = []
    for c in node.children:
        if isinstance(c, nodes.Text):
            out.append(esc(str(c)))
        elif isinstance(c, nodes.inline):
            target, title = c["target"], c["title"]
            if c["kind"] == "ref":
                href, label = REFS[target], esc(title or REF_TITLES[target])
                out.append(f'<a href="{href}">{label}</a>' if href.startswith("#") else external(href, label))
            else:
                data = source(target)
                if len(data) > MAX_BYTES:
                    size = f" ({len(data) / 1e6:.0f} MB, on GitHub)"
                    out.append(external(f"{REPO}/{target}", esc(title)) + size)
                else:
                    (OUT / target).write_bytes(data)
                    out.append(f'<a href="{target}" download>{esc(title)}</a>')
        elif isinstance(c, nodes.reference):
            out.append(external(c["refuri"], inline(c)))
        elif isinstance(c, nodes.emphasis):
            text = c.astext()
            out.append(external(ANCHORS[text], esc(text)) if text in ANCHORS else f"<em>{inline(c)}</em>")
        elif isinstance(c, nodes.strong):
            out.append(f"<strong>{inline(c)}</strong>")
        elif isinstance(c, nodes.literal):
            out.append(f"<code>{esc(c.astext())}</code>")
        elif isinstance(c, nodes.target):
            pass
        else:
            raise SystemExit(f"inline: no rule for {c.__class__.__name__}: {c.astext()[:80]}")
    return "".join(out)


def shape(s, w: int, h: int) -> str:
    kind, v = s[0], s[1:]
    px = [round(n * (w if i % 2 == 0 else h) / 100, 1) for i, n in enumerate(v)]
    if kind == "e":
        return '<ellipse cx="{}" cy="{}" rx="{}" ry="{}"/>'.format(*px)
    if kind == "r":
        return '<rect x="{}" y="{}" width="{}" height="{}" rx="10"/>'.format(*px)
    return f'<polygon points="{" ".join(map(str, px))}"/>'


def color(photo: str, i: int) -> str:
    return "c-" + COLORS[MARKS[photo][i]["part"]]


def term(photo: str, i: int, text: str) -> str:
    return f'<span class="term {color(photo, i)}" role="button" tabindex="0" aria-pressed="false" data-mark="{photo}:{i}">{text}</span>'


def link_terms(photo: str, marks, words: str, caption: str) -> tuple[str, str]:
    """Wraps the words each mark belongs to: in the step, else in the caption."""
    texts = [words, caption]
    edits: list[list[tuple[int, int, int]]] = [[], []]
    for i, m in enumerate(marks):
        if "text" not in m:
            continue
        before, mid, after = re.fullmatch(r"(?:(.*)\[)?(.*?)(?:\](.*))?", m["text"]).groups()
        want = [esc(p or "") for p in (before, mid, after)]
        for k, t in enumerate(texts):
            # only inside one run of text, never in a tag
            at = re.search(r"(?<![\w<])" + re.escape("".join(want)) + r"(?!\w)(?![^<]*>)", t)
            if at:
                start = at.start() + len(want[0])
                edits[k].append((start, start + len(want[1]), i))
                break
        else:
            raise SystemExit(f"{photo}: the step no longer says {m['text']!r}")
    for k, es in enumerate(edits):
        es.sort(reverse=True)
        for (s0, _, _), (_, e1, j) in zip(es, es[1:]):
            if e1 > s0:
                raise SystemExit(f"{photo}: the words of two marks overlap ({marks[j]['text']!r})")
        for s0, e0, i in es:
            texts[k] = texts[k][:s0] + term(photo, i, texts[k][s0:e0]) + texts[k][e0:]
    return texts[0], texts[1]


def figure(node, words: str = "") -> tuple[str, str]:
    """The figure, and the step's words with this photo's terms linked."""
    uri = node.next_node(nodes.image)["uri"]
    src, w, h = picture(uri)
    photo, cap = Path(uri).stem, node.next_node(nodes.caption)
    marks, caption = MARKS.get(photo, []), inline(cap)
    used.add(photo)
    parts = {m["part"] for m in marks}
    if len({COLORS[p] for p in parts}) < len(parts):
        raise SystemExit(f"{photo}: two parts have the same colour: {sorted((COLORS[p], p) for p in parts)}")
    words, caption = link_terms(photo, marks, words, caption)
    svg = legend = ""
    if marks:
        # big shapes first, so a small one inside a big one stays reachable
        def area(m):
            s = m["shapes"][0]
            xs, ys = (s[1::2], s[2::2]) if s[0] == "p" else ((0, s[3] * (2 if s[0] == "e" else 1)), (0, s[4] * (2 if s[0] == "e" else 1)))
            return (max(xs) - min(xs)) * (max(ys) - min(ys))

        groups = ""
        for i, m in sorted(enumerate(marks), key=lambda im: -area(im[1])):
            label = m.get("label") or re.sub(r"^(?:.*\[)?(.*?)(?:\].*)?$", r"\1", m["text"])
            label = re.sub(r"^[Tt]he ", "", label)
            body = "".join(shape(s, w, h) for s in m["shapes"])
            ring = " ring" if m.get("ring") else ""
            groups += (
                f'<g class="mark {color(photo, i)}{ring}" data-mark="{photo}:{i}" data-label="{esc(label[0].upper() + label[1:])}">'
                f'<g class="case">{body}</g><g class="line">{body}</g></g>'
            )
        svg = f'<svg viewBox="0 0 {w} {h}" aria-hidden="true">{groups}</svg><span class="tip" aria-hidden="true"></span>'
        named = [term(photo, i, esc(m["label"])) for i, m in enumerate(marks) if "text" not in m]
        legend = f'<div class="legend">{"".join(named)}</div>' if named else ""
    return (
        f'<figure><div class="shot" style="--ar:{w / h:.4f}"><img src="{src}" alt="{esc(cap.astext())}" '
        f'width="{w}" height="{h}" loading="lazy" decoding="async" />{svg}'
        f'<button class="zoom" type="button" aria-label="Enlarge the photo">{ZOOM}</button></div>'
        f"<figcaption>{caption}</figcaption>{legend}</figure>"
    ), words


ZOOM = (
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>'
)


def table(node) -> str:
    def cells(row, tag):
        return "".join(f"<{tag}>{''.join(block(b, tight=True) for b in e.children)}</{tag}>" for e in row.children)

    head = "".join(f"<tr>{cells(r, 'th')}</tr>" for r in node.next_node(nodes.thead).children)
    body = "".join(f"<tr>{cells(r, 'td')}</tr>" for r in node.next_node(nodes.tbody).children)
    return f'<div class="scroll-x"><table class="spec"><thead>{head}</thead><tbody>{body}</tbody></table></div>'


def block(n, tight=False) -> str:
    if isinstance(n, nodes.paragraph):
        return inline(n) if tight else f"<p>{inline(n)}</p>"
    if isinstance(n, (nodes.bullet_list, nodes.enumerated_list)):
        tag = "ul" if isinstance(n, nodes.bullet_list) else "ol"
        items = "".join(f"<li>{''.join(block(b, tight=True) for b in li.children)}</li>" for li in n.children)
        return f"<{tag}>{items}</{tag}>"
    if isinstance(n, nodes.figure):
        return figure(n)[0]
    if isinstance(n, nodes.image):
        src, w, h = picture(n["uri"])
        return f'<img class="part" src="{src}" alt="" width="{w}" height="{h}" loading="lazy" decoding="async" />'
    if isinstance(n, nodes.table):
        return table(n)
    if isinstance(n, nodes.Admonition):
        kind = n.__class__.__name__
        return f'<div class="note {kind}"><b class="kind">{kind.capitalize()}</b>{"".join(map(block, n.children))}</div>'
    if isinstance(n, (nodes.target, nodes.comment)):
        return ""
    raise SystemExit(f"block: no rule for {n.__class__.__name__}: {n.astext()[:80]}")


def step_title(n):
    """A step opens with a paragraph that is one bold "N. Title." line."""
    if isinstance(n, nodes.paragraph) and len(n.children) == 1 and isinstance(n.children[0], nodes.strong):
        return re.fullmatch(r"(\d+)\.\s+(.*?)\.?", n.astext())
    return None


def flow(children, sid: str, level: int) -> str:
    """Steps become rows: words on the left, the photo on the right."""
    out, step = [], None

    def close():
        if step:
            words, pics = "".join(step["words"]), ""
            for f in step["figs"]:
                pic, words = figure(f, words)
                pics += pic
            out.append(
                f'<li class="step{"" if pics else " plain"}" id="{sid}-{step["n"]}"><div class="words">'
                f'<span class="num">{int(step["n"]):02d}</span><h{level}>{step["title"]}</h{level}>{words}</div>'
                + (f'<div class="pics">{pics}</div>' if pics else "")
                + "</li>"
            )

    for n in children:
        m = step_title(n)
        if m:
            close()
            if not step:
                out.append('<ol class="steps">')
            step = {"n": m[1], "title": esc(m[2]), "words": [], "figs": []}
        elif step:
            if isinstance(n, nodes.figure):
                step["figs"].append(n)
            else:
                step["words"].append(block(n))
        elif isinstance(n, nodes.paragraph) and re.fullmatch(r"\w+:", n.astext()):
            out.append(f"<h{level}>{esc(n.astext()[:-1])}</h{level}>")
        else:
            out.append(block(n))
    close()
    if step:
        out.append("</ol>")
    return "".join(out)


def parse(name: str):
    settings = {"report_level": 2, "halt_level": 2, "doctitle_xform": False, "smart_quotes": False}
    return publish_doctree(source(f"{name}.rst").decode(), settings_overrides=settings)


def page(name: str, sid: str, eyebrow: str) -> tuple[str, str]:
    top = next(c for c in parse(name).children if isinstance(c, nodes.section))
    title = re.sub(r"^\d+\.\s*", "", top.next_node(nodes.title).astext())
    kids = [c for c in top.children if not isinstance(c, nodes.title)]
    body = flow([c for c in kids if not isinstance(c, nodes.section)], sid, 3)
    subnav = []
    for s in (c for c in kids if isinstance(c, nodes.section)):
        h = s.next_node(nodes.title).astext()
        hid = HEADING_IDS.get((name, h)) or f"{sid}-{re.sub(r'[^a-z0-9]+', '-', h.lower()).strip('-')}"
        rest = [c for c in s.children if not isinstance(c, nodes.title)]
        body += f'<div class="sub"><h3 id="{hid}">{esc(h)}</h3>{flow(rest, sid, 4)}</div>'
        subnav.append(f'<li><a href="#{hid}">{esc(h)}</a></li>')
    nav = f'<li><a href="#{sid}">{esc(title)}</a>{"<ul>" + "".join(subnav) + "</ul>" if subnav else ""}</li>'
    return (
        f'<section class="part" id="{sid}"><header><span class="eyebrow">{eyebrow}</span><h2>{esc(title)}</h2></header>'
        f"{body}</section>\n",
        nav,
    )


def main():
    for d in ("img", "files"):
        (OUT / d).mkdir(parents=True, exist_ok=True)
        for f in (OUT / d).iterdir():
            if f.stem not in CLEAN:
                f.unlink()
    top = next(c for c in parse("index").children if isinstance(c, nodes.section))
    # The frame's hero shows the finished car and links the Slack; the battery
    # warning goes first, before any step.
    intro = "".join(block(c) for c in top.children if not isinstance(c, (nodes.title, nodes.figure, nodes.note)))
    sections, navs = zip(*(page(*p) for p in PAGES))
    if gone := (MARKS.keys() | CLEAN.keys()) - used:
        raise SystemExit(f"marked photos that the docs no longer use: {sorted(gone)}")
    out = (ROOT / "scripts/build-3d-car.template.html").read_text()
    for key, value in {"NAV": "".join(navs), "INTRO": intro, "SECTIONS": "".join(sections)}.items():
        assert f"<!--{key}-->" in out, key
        out = out.replace(f"<!--{key}-->", value)
    (OUT / "index.html").write_text(out)
    size = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    print(f"{OUT.relative_to(ROOT)}: {len(images)} images, {size / 1e6:.1f} MB in all")


main()
