#!/usr/bin/env python3
"""Copy a post package, removing the empty Photoshop/IPTC APP13 block from its JPEGs.

Usage (run with -I, from outside the package; the package is untrusted data):

    python3 -I docs/qa/class-posts/strip_app13.py <package folder> <new empty folder>

Why: the post writer's Safari path (Safari cannot encode WebP, so the writer
falls back to JPEG through Apple's ImageIO) adds a 58-byte APP13 segment
(marker FF ED, length field 56) holding "Photoshop 3.0", an empty IPTC record
(8BIM 0x0404, size 0) and that record's digest (8BIM 0x0425, the MD5 of
nothing). scripts/publish-post.mjs refuses every APP13. For the ESE 6150 class
posts (2026-12-18) the lead ruled that this exact block is stripped by the
maintainers rather than sent back to the teams.

What it does, and nothing else:
- copies post.md and post.json and every news-*.jpg / news-*.webp file of the
  folder; any other file (a GIF, a README, a hidden file) is skipped and
  listed, never copied;
- in each JPEG, walks the marker segments from SOI up to SOS and drops only the
  APP13 segment, if and only if it is byte for byte the empty block above; any
  other APP13 stops the script (exit 1) before anything is written;
- copies every other byte verbatim (no decoding, no re-encoding), and checks
  that the output equals the input with exactly those 58 bytes cut out;
- checks with ImageMagick that the decoded pixels are identical
  (`compare -metric AE` = 0) and the width and height unchanged;
- in the copy's post.json, changes only the "bytes" number of each rewritten
  JPEG (text substitution, so nothing else in the file moves), then checks
  that the parsed JSON differs from the original in those numbers only.

It prints one TSV row per JPEG: name, bytes before, bytes after, AE, size.
"""

import json
import os
import re
import shutil
import subprocess
import sys

EMPTY_IPTC_APP13 = (
    b"\xff\xed\x00\x38"  # APP13, length 56 (the length field counts itself)
    + b"Photoshop 3.0\x00"
    + b"8BIM\x04\x04\x00\x00\x00\x00\x00\x00"  # IPTC-NAA record, empty name, size 0
    + b"8BIM\x04\x25\x00\x00\x00\x00\x00\x10"  # IPTC digest, empty name, size 16
    + bytes.fromhex("d41d8cd98f00b204e9800998ecf8427e")  # MD5 of zero bytes
)
assert len(EMPTY_IPTC_APP13) == 58

STANDALONE = {0x01} | set(range(0xD0, 0xD8))  # TEM, RST0-7: no length field


def fail(msg):
    print(f"strip_app13: STOP: {msg}", file=sys.stderr)
    sys.exit(1)


def strip(buf, name):
    """Return (new bytes, offset of the removed segment or None)."""
    if buf[:2] != b"\xff\xd8":
        fail(f"{name}: not a JPEG (no SOI)")
    p = 2
    found = []
    while True:
        if p + 4 > len(buf) or buf[p] != 0xFF:
            fail(f"{name}: no marker at offset {p}")
        marker = buf[p + 1]
        if marker == 0xFF:  # fill byte
            p += 1
            continue
        if marker in STANDALONE:
            p += 2
            continue
        length = int.from_bytes(buf[p + 2 : p + 4], "big")
        if length < 2 or p + 2 + length > len(buf):
            fail(f"{name}: segment 0x{marker:02X} at {p} runs past the file")
        if marker == 0xED:
            seg = buf[p : p + 2 + length]
            if seg != EMPTY_IPTC_APP13:
                fail(f"{name}: APP13 at offset {p} (length {length}) is not the empty IPTC block: {seg[:80].hex()}")
            found.append(p)
        if marker == 0xDA:  # SOS: everything from here is copied verbatim
            break
        p += 2 + length
    if len(found) > 1:
        fail(f"{name}: {len(found)} APP13 segments, expected at most one")
    if not found:
        return buf, None
    at = found[0]
    out = buf[:at] + buf[at + len(EMPTY_IPTC_APP13) :]
    assert out == buf[:at] + buf[at + 58 :] and len(out) == len(buf) - 58
    return out, at


def magick_size(path):
    r = subprocess.run(["identify", "-format", "%w %h", path + "[0]"], capture_output=True, text=True, check=True)
    w, h = r.stdout.split()
    return int(w), int(h)


def magick_ae(a, b):
    r = subprocess.run(["compare", "-metric", "AE", a, b, "null:"], capture_output=True, text=True)
    # compare writes the metric to stderr; exit 0 = identical, 1 = different, 2 = error
    if r.returncode == 2:
        fail(f"compare failed on {a}: {r.stderr.strip()}")
    return r.stderr.strip()


def main():
    if len(sys.argv) != 3:
        fail("usage: strip_app13.py <package folder> <new empty folder>")
    src, dst = (os.path.abspath(a) for a in sys.argv[1:])
    if not os.path.isdir(src) or os.path.islink(src):
        fail(f"{src} is not a folder")
    if os.path.exists(dst) and os.listdir(dst):
        fail(f"{dst} exists and is not empty")

    keep, skipped = [], []
    for name in sorted(os.listdir(src)):
        path = os.path.join(src, name)
        ok = (
            os.path.isfile(path)
            and not os.path.islink(path)
            and (name in ("post.md", "post.json") or re.fullmatch(r"news-[a-z0-9-]+\.(jpg|webp)", name))
        )
        (keep if ok else skipped).append(name)
    if "post.md" not in keep or "post.json" not in keep:
        fail("post.md or post.json is missing")

    # Read and check everything before writing anything.
    data = {n: open(os.path.join(src, n), "rb").read() for n in keep}
    rewritten = {}
    for n in keep:
        if n.endswith(".jpg"):
            out, at = strip(data[n], n)
            if at is not None:
                rewritten[n] = (len(data[n]), len(out), at, out)

    pj_text = data["post.json"].decode("utf-8")
    new_text = pj_text
    for n, (before, after, _, _) in rewritten.items():
        pat = re.compile(r'("name":\s*"' + re.escape(n) + r'",\s*"bytes":\s*)' + str(before) + r"\b")
        new_text, count = pat.subn(lambda m: m.group(1) + str(after), new_text)
        if count != 1:
            fail(f"post.json: found {count} 'bytes' fields to update for {n}, expected 1")
    old_j, new_j = json.loads(pj_text), json.loads(new_text)
    for f in new_j["files"]:
        if f["name"] in rewritten:
            f["bytes"] = rewritten[f["name"]][0]
    if old_j != new_j:
        fail("post.json: the edit changed more than the byte counts")

    os.makedirs(dst, exist_ok=True)
    for n in keep:
        out_bytes = rewritten[n][3] if n in rewritten else data[n]
        if n == "post.json":
            out_bytes = new_text.encode("utf-8")
        with open(os.path.join(dst, n), "xb") as fh:
            fh.write(out_bytes)
        shutil.copystat(os.path.join(src, n), os.path.join(dst, n))

    print("name\tbytes_before\tbytes_after\tapp13_offset\tAE\tsize_before\tsize_after")
    bad = 0
    for n, (before, after, at, _) in rewritten.items():
        a, b = os.path.join(src, n), os.path.join(dst, n)
        ae = magick_ae(a, b)
        sa, sb = magick_size(a), magick_size(b)
        if ae != "0" or sa != sb:
            bad += 1
        print(f"{n}\t{before}\t{after}\t{at}\t{ae}\t{sa[0]}x{sa[1]}\t{sb[0]}x{sb[1]}")
    for n in keep:
        if n.endswith(".jpg") and n not in rewritten:
            print(f"{n}\t{len(data[n])}\t{len(data[n])}\t-\t(no APP13, copied)\t-\t-")
    if skipped:
        print("skipped (not copied): " + ", ".join(skipped))
    if bad:
        fail(f"{bad} file(s) decoded differently or changed size")


if __name__ == "__main__":
    main()
