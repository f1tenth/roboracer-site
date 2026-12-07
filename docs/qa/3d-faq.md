# QA: questions on /3d (`revamp/3d-faq`, 2026-12-07)

Request: Cedric, relaying Rahul Mangharam's Slack message (2026-12-07): an FAQ
of collapsible questions, to keep adding to, as part of section 04 of /3d
("The first 3D race", ICRA 2027, Seoul). A first cut on /about was moved here
the same day (Cedric: the /about link was a slip).

## What changed
- `public/data/going3d.json` `race.faq_heading` and `race.faq` (`id`, `q`,
  `a`, optional `link {label, href}`). A new question is a JSON edit.
- `/3d` section 04: under the race grid, an h3 and the questions as a ruled
  list on the ink (no bordered panels on ink), max 60rem.
- `FaqList` gained `on="ink"` for the ruled list (`FOLD_SUMMARY_INK`: light
  text, magenta-bright hover, light focus ring) and draws an answer's `link`
  after its text (LearnLink: new tab, screen-reader note). The type
  `CourseFaq` is now `Faq`, shared by the course pages and /3d.

## Copy (Rahul's answers, house voice)
1. Will ICRA 2027 also have a standard 2D track, or only the off-road 3D one?
   Only the off-road 3D track, for now. That may change, and we want to hear
   what the community thinks. [Tell us on Slack]
2. Will the other competitions switch to 3D non-planar tracks, or only ICRA?
   Only ICRA 2027 for now. Future seasons will bring more and more 3D races,
   and 2D races will continue alongside them.
   (Rahul wrote "this year"; the page says "ICRA 2027" so it stays true later.)

## Checks (dev server, port 4196)
- `npm run lint`, `npm run build`: pass.
- 1440x900, 768x1024, 390x844, each with and without reduced motion: both
  questions render, open by Enter on a focused question and by click, no
  console errors, one h1. Captures in `docs/qa/3d-faq/` (git-ignored).
- Colours on ink: heading and questions `text-on-ink`, answers
  `text-on-ink-muted` (the section lead's AA pair).
- Native `<details>`: opens without JavaScript; find-in-page reaches closed answers.
- `/about` is back to `main` byte for byte.
