# QA: Reference Car build guide at /3d/car/ (`revamp/3d-car-build`, 2026-12-18)

A temporary page. The RoboRacer 3D guide is merged in `f1tenth/f1tenth_doc`, but
Read the Docs does not build the new version, so the guide is a 404 there.
Nothing on the site links to this page yet.

## What changed
- `public/3d/car/`: a static page in the style of `/sim/`. 55 steps, the parts
  list, the hardware table, and the laser-cut and 3D-print files.
- `scripts/build-3d-car.py` generates the page from `origin/main` of the docs
  repo. Do not edit `index.html` by hand. To update it:
  `uv run scripts/build-3d-car.py ../f1tenth_doc`
- `scripts/build-3d-car.marks.json`: 143 marked parts on 57 photos. Point at, tap
  or focus a part in the text or in the photo, and both light up. A part keeps one
  colour through the whole guide. The generator stops if the docs change a marked
  phrase or photo.
- `fan_guard.stl` (4 MB) and `fan_guard.step` (58 MB) link to GitHub, because of
  the 1.5 MB limit.

## Checks (production build, `vite preview`)
- `npm run lint`, `npm run build`: pass.
- 1440, 768 and 390 px: no sideways scrolling, no console errors, one h1.
- axe at the three widths: no violations.
- Every mark can be reached with the mouse and has one term in the text. Click to
  hold, Escape, keyboard focus, tap on a phone, and the enlarged photo: pass.
- Reduced motion: no smooth scrolling, animations or transitions.
- Without JavaScript: the full text, the photos and the circles show.
- External links: all return 200, except the Slack invite. Slack blocks automated
  requests (403). It is the invite that the rest of the site uses.

## Open
- Design review of the page and the highlight colours.
- Link the page from /3d when the Reference Car is released.
- Remove the page and its scripts when Read the Docs shows the guide.
