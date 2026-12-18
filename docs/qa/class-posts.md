# QA: ESE 6150 class posts and their roundup

Branch `revamp/class-posts`, 2026-12-18. Scripts and screenshots: `docs/qa/class-posts/`.

## What changed

- 14 hosted posts, one per ESE 6150 team (Fall 2026), published with `scripts/publish-post.mjs`. They have no card on `/news`.
- The roundup, `/news/ese-6150-fall-2026`: intro, the 14 posts as a looping strip with a full index (`collection`), the Race 3 bracket framed from the class leaderboard (`bracket`), the top 5 MPC laps on Spielberg with the replay (`leaderboard`). It is the `/news` lead; the AuRoRus post is the first card of the 2026 list.
- Team posts: a series breadcrumb and previous/next links.
- `/race`: the Leaderboard section features lab 7, MPC on Spielberg (was lab 4), with posters RACE-LB-05/06.

## Checks and results

- `npm run lint`, `npm run build`, `node scripts/check-post-writer.mjs`: pass (the build's only warning is the existing chunk over 500 kB).
- Texts and pictures against the teams' packages: 13 texts identical, team 7 differs in six picture paths only (its GIFs became mp4 clips); 44 pictures byte-identical; the 19 JPEGs of teams 7, 10 and 14 differ only by an empty 58-byte APP13 segment that was removed (rebuilt byte for byte from the originals).
- The 15 post pages at 1440 (`smoke_posts.py`): title, no console error, no failed request, every image loaded, every clip has its poster. Team 7's six clips play.
- Roundup and a member page at 1440 and 390: no horizontal overflow, no console error.
- The strip (`collection_fixture.py`, 93 of 93): keyboard order, focus reveal, pause on hover and on touch, the scroll row under reduced motion, axe with zero violations.
- The bracket and board sections (`boards_check.py`) on the roundup at 1440, 390 and 1440 dark, and `/race` at 1440 and 390: no horizontal overflow, no scroll jump and no focus theft while the frames load, posters load, five rows of lab 7 Spielberg. The only failed request is the board's own `data/archive/index.json` 404.
- `/news` at 1440: the lead is the roundup; the 2026 list shows 16 cards, from AuRoRus to UPenn's ICRA 2026 post; two fold.
- External links in the 14 posts: 200, except eight links to private class repositories (teams 7, 9, 10, 11, 13). All 21 YouTube embeds are public.

## Known

- The bracket frame does not scroll (a scrolling frame would show the board's dark page background to dark-mode visitors). The Schedule tab is longer than the frame and is cut; on a 390 px phone the last standings row is cut by about 12 px. The link under the frame opens the board's own page.
- The posts are published as written: team 14 writes "ESE6510", team 11's videos are plain links, team 12's second numbered list restarts at 1.

## Not run

- axe on the bracket and board sections; their 1280, 1024 and 768 captures; a click on Standings inside the frame.
- `/learn/courses` after the change to `LeaderboardFeature.more` (now optional; the page still passes its own).
- Safari, Firefox, a real touch device.
