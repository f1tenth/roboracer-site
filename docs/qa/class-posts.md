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

## Follow-up, 2026-12-19

### What changed

- The strip runs as two rows from 12 members: posts 1 to 7 travel left, posts 8 to 14 (still laid out left to right) travel right, at the same speed. Hover, keyboard focus and the Pause control hold both rows. Under reduced motion: two rows the reader swipes.
- A YouTube video marked `autoplay` in a post's `media` starts by itself once it is on screen, muted and looped, with Pause and Sound (`YouTubeLoop`). Set on the first video of team 7's post.
- `margin`: a clip or a video in the left margin of a text without headings, from 1280 px wide. The roundup shows team 7's video there, with a link to their post.
- The byline names the course's four teaching assistants (2026-12-18).

### Checks and results

- `npm run lint`, `npm run build`, `node scripts/check-post-writer.mjs`: pass.
- The strip (`collection_fixture.py`, 155 of 156 on the fixture and the real roundup; the one failure is the console check, on messages from the leaderboard frame and the YouTube player, none from the strip): Team 1 to 7 above Team 8 to 14; over 2 s the rows move -63.9 and +63.9 px at 1440, -117.5 and +117.5 px at 390; hovering either row holds both; the Pause control holds and releases both (touch, 390); 14 tab stops in order with each focused card inside the window, at 1440 and 390; no horizontal overflow; under reduced motion two still rows that scroll sideways; axe on the section with zero violations.
- A second pass by hand at 1440: the same order, -62.9 and +62.9 px in 2 s, 0 and 0 while hovering row 2, 14 of 14 focused cards inside the window.
- Team 7's video at 1440 and 390: the poster until it is scrolled into view, then the muted looping player with Pause and Sound; under reduced motion the poster and its play button only; axe on the figure with zero violations; no console error.
- The margin video on the roundup: mounted at 1280, 1440 and 1920 (310, 345 and 460 px wide), level with the first paragraph; not mounted at 1024 or 390; its control reads Play 2.5 s after scrolling 3,200 px away and Pause again once back; under reduced motion the poster only; axe with zero violations; no horizontal overflow.
- The AuRoRus post keeps its table of contents and shows no margin media.

### Known

- A wrapper-level Tailwind variant cannot pause the marquee (the unlayered `animation` shorthand wins, measured), so the two-row hold is an unlayered rule in `index.css`. The landing reel's `focus-within` variant is the same kind of utility and was not touched.
- Each row takes its own tallest card's height (424 and 433 px at 1440).
- The margin video and team 7's video load YouTube's player without a click, except under reduced motion or Data Saver.

### Not run

- Safari, a real touch device, the two videos in Firefox.

## Follow-up 2, 2026-12-19

### What changed

- Title: "RoboRacer at Penn: 14 teams, from Model Predictive Control to MPPI and RL" on the post and the news lead.
- Two class pictures Cedric supplied. The staircase picture sits under the margin's video (`margin.photo`, wide screens only, 960 px file, caption links to the 2400 px file). The track picture sits in the text after the second paragraph, on every screen (`zoom`).
- In the three class posts that used it (teams 2, 7 and 9), F1TENTH reads RoboRacer: two titles, team 7's cover alt and caption, five sentences. Slugs, media file names and links keep the old word. Team 7's "SOCCER1TENTH" is their gear's name and stays.

### Checks and results

- `npm run lint`, `npm run build`, `node scripts/check-post-writer.mjs`: pass.
- Title at 1440, 1920 and 390: four lines on the post (six at 390), three on the news lead (four at 390), no horizontal overflow.
- Pictures at 1280, 1440 and 1920: both loaded; the staircase picture is the margin's width (310, 345, 460 px) under the video; the track picture is the text's width (552, 552, 736 px). At 390 the track picture shows (342 px wide) and the margin is not mounted. No horizontal overflow, no console error beyond the two known 404s.
- Source files were Display P3; the three published files are sRGB with no EXIF, ICC or comment (165, 768 and 436 KB).
- Visible text and image alt text of the roundup and of the posts of teams 2, 7 and 9, read in the browser at 1440: zero matches for F1TENTH in any spelling. The strip shows the two new titles.

### Known

- The news page keeps F1TENTH in older items where it is the name of the time (the rename announcement, team names, links).
- The staircase picture is not shown below 1280 px, like the margin's video.

### Not run

- Safari, a real touch device.
