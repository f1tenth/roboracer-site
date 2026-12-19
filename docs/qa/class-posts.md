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

## Follow-up 3, 2026-12-19: YouTube's overlay on the self-started video

### The report

Cedric, in Firefox: "every time i load the soccer video the youtube play signs comes in front and blocks a good chunk of the video (even if my cursor is not on it)".

### What was measured

- Whenever playback starts (first start, a resume, a seek, each loop restart), YouTube draws its own overlay over the picture: title and channel, previous / pause / next, a link button, its logo. It is gone 4.00 to 4.08 s after the player reports state 1, in Firefox and in Chromium. On the margin's 345 px frame it covers most of the picture. A pause draws nothing.
- A Firefox set to block every autoplay (`media.autoplay.default: 5`) never starts the video: YouTube's red play button stayed over the frame for good, while the page's controls read Pause.

### What changed (`YouTubeLoop`)

- A self-started loop keeps its poster drawn over the frame until the player has played for 5 s without a break, brings it back 0.8 s before the video ends and before each resume, and fades it out (300 ms) once the overlay is gone.
- The loop's frame takes no pointer events and no focus: a hover no longer calls the overlay back, and Pause and Sound under the frame are its controls.
- A self-started player that has answered but is not playing after 4 s on screen is taken down for the poster and its play disc, what reduced-motion readers get. A click starts it with sound. Pause and Sound show only once the player has played.

### Checks and results

- The helper's runs (dev server; roundup and team 7's post, Firefox and Chromium at 1440, Chromium at 390 touch): 243 to 261 samples per run with the overlay up, every one with the poster at full opacity; hover, Pause then Play, scrolling 3,000 px away and back, and the loop restart at 37 s all clean. `/about`'s loop still mounts and plays. Reduced motion: poster and play disc, no frame until a click. 45 Tabs: the frame never takes focus. axe on the block with the poster up and down: zero violations.
- A second pass on the built site, by hand: Firefox and Chromium at 1440, sampled every 0.25 s for 11 s after load and for 2.5 s with the mouse moving over the frame: 0 samples with YouTube's overlay showing through; the poster was fully off 7.4 s (Firefox) and 6.8 s (Chromium) after load, with the video running. Firefox with every autoplay blocked: after 9 s the poster with its play button and no frame; after a click the video plays with sound.
- `npm run lint` and `npm run build`: pass.

### Known

- The loop shows its still poster for about 5 s after it starts and for about 6 s around each restart (of 37 s). The alternative measured was YouTube's overlay itself. A video file of ours (a clip) has no overlay at all.
- A click-started player (reduced motion, blocked autoplay) shows YouTube's overlay for its 4 s: the reader asked for the video and hears it.
- Firefox refuses port 4190 (a restricted port): preview on another one.

### Not run

- Safari, a real touch device, Cedric's own Firefox profile.
