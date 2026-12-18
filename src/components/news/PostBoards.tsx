import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Section from "../ui/Section";
import SectionHeader from "../ui/SectionHeader";
import Button from "../ui/Button";
import Leaderboard from "../race/Leaderboard";
import type { PostBoard, PostBracket } from "./postData";

/**
 * The class leaderboard's full-screen bracket view (`?lab=<race>&full`) as
 * the board lays it out in a window of a given size, measured on 2026-12-18
 * on Race 3 in fresh windows (docs/LEADERBOARD.md, "A race bracket in a
 * post"). The view has no embed mode, so the frame gets a window the view
 * fits in and the card shows only the view.
 */
const VIEW = {
  /** The Bracket tab's heats are 1268 px wide inside 20 px of padding a
   * side: a window narrower than 1308 px scrolls them sideways. 12 px more
   * for type that sets a little wider elsewhere. */
  naturalW: 1320,
  /** The board's page starts 24 px down its window (its main column's top
   * padding, in the board's body colour: dark in a dark-mode browser, which
   * the frame's `color-scheme` does not change in Chromium). The viewer,
   * light in every scheme, starts there with its gradient rule and fills
   * the window; the card's crop starts at it. */
  top: 24,
  /** A window this tall shows the whole Bracket tab while the viewer's
   * header is one row (745 px down; Standings 620, Schedule 995 and cut). */
  height: 760,
  /** Under this width the header wraps: the Bracket tab ends 803 px down
   * and Standings 860 (at 354 px), so the window is taller. */
  wrapsBelow: 640,
  heightWrapped: 872,
  /** The team names, the bracket's reading type (seeds and scores are
   * smaller still). */
  namePx: 12,
};

/** Below this the scaled names are too small to read: no scaling, and the
 * view's own narrow layout scrolls sideways in the frame instead. */
const MIN_NAME_PX = 10.5;

type Fit = { frameW: number; frameH: number; scale: number };

/** The frame's window for a card `width` px wide: scaled down to the card
 * while the names stay readable, else the card's own width, unscaled. */
function fitFor(width: number): Fit {
  const frameW = Math.max(VIEW.naturalW, width);
  const scale = Math.min(1, width / frameW);
  if (VIEW.namePx * scale >= MIN_NAME_PX) return { frameW, frameH: VIEW.height, scale };
  return { frameW: width, frameH: width < VIEW.wrapsBelow ? VIEW.heightWrapped : VIEW.height, scale: 1 };
}

/** How long a narrower window waits before the frame is loaded afresh
 * (below). */
const RELOAD_AFTER_MS = 400;
/** The view draws its bracket a moment after its page's `load` (it reads its
 * data first) and shows the board's own page until then (dark in a
 * dark-mode browser): the frame stays transparent over the placeholder that
 * long, as the replay's poster does. */
const REVEAL_AFTER_MS = 900;

/**
 * A race bracket from the class leaderboard, between a post's collection and
 * its board. The board's own full-screen view, framed: on a wide screen the
 * whole bracket at once (the view's window is as wide as the bracket needs,
 * or as the card when that is wider, and is scaled down to the card, never
 * up), on a narrower one the view at the card's width, unscaled, its rounds
 * scrolling sideways inside. The card shows only the view (the crop above
 * it), at the height the Bracket tab needs, reserved before the frame loads.
 *
 * The view reads the officials' results sheet in the reader's browser, so
 * it is loaded lazily, as the replay is. It focuses nothing as it opens
 * (checked), so it needs none of the replay's focus guard. Its tabs are
 * links within its own page (#schedule, #standings): each adds an entry to
 * the browser's history, as any frame's navigation does.
 */
export function PostBracketSection({ bracket }: { bracket: PostBracket }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  // Bumped to load the frame afresh (below).
  const [run, setRun] = useState(0);
  // The widest window the current frame has been given.
  const widest = useRef(0);
  const [shown, setShown] = useState(false);
  const revealTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(revealTimer.current), []);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = width === null ? null : fitFor(width);
  const frameW = fit?.frameW ?? 0;

  // The view sizes its bracket's wires to the widest window it has had and
  // never gives the width back: a window that grew past the bracket's own
  // width and then narrowed (a resized browser) would scroll the bracket
  // sideways. Such a frame is loaded afresh once the resize settles.
  useEffect(() => {
    if (!frameW) return;
    if (frameW >= widest.current) {
      widest.current = frameW;
      return;
    }
    if (widest.current <= VIEW.naturalW) {
      widest.current = frameW;
      return;
    }
    const id = window.setTimeout(() => {
      widest.current = frameW;
      window.clearTimeout(revealTimer.current);
      setShown(false);
      setRun((n) => n + 1);
    }, RELOAD_AFTER_MS);
    return () => window.clearTimeout(id);
  }, [frameW]);

  return (
    <Section width="page" rule aria-labelledby="bracket-title">
      <SectionHeader
        id="bracket-title"
        eyebrow={bracket.eyebrow ?? undefined}
        title={bracket.heading}
        lead={bracket.lead ?? undefined}
      />
      <div
        ref={cardRef}
        className="relative overflow-hidden rounded-media border border-ink-950/10 bg-paper-100"
        // The card's height is the view's, set before the frame arrives; the
        // 2 px are the hairlines.
        style={fit ? { height: (fit.frameH - VIEW.top) * fit.scale + 2 } : { height: VIEW.height - VIEW.top }}
      >
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <span className="text-small text-text-muted">Loading the bracket…</span>
        </div>
        {fit && (
          <iframe
            key={run}
            src={bracket.src}
            title={bracket.frame_title}
            loading="lazy"
            // The view needs its scripts and its own origin (its data, the
            // results sheet); a link in it opens a new tab, never this page.
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="strict-origin-when-cross-origin"
            // The view runs 48 px past its window (dark in a dark-mode
            // browser): the window does not scroll, so only the view shows,
            // and a wheel over it scrolls this page.
            scrolling="no"
            onLoad={() => {
              window.clearTimeout(revealTimer.current);
              revealTimer.current = window.setTimeout(() => setShown(true), REVEAL_AFTER_MS);
            }}
            className={`absolute left-0 top-0 max-w-none origin-top-left border-0 ${shown ? "" : "opacity-0"}`}
            style={{
              width: fit.frameW,
              height: fit.frameH,
              // Firefox gives a light frame a light page; Chromium does not,
              // hence the crop as well.
              colorScheme: "light",
              transform: `translateY(${-VIEW.top * fit.scale}px) scale(${fit.scale})`,
            }}
          />
        )}
      </div>
      <div className="mt-8">
        <Button href={bracket.href} variant="secondary" target="_blank" rel="noopener noreferrer">
          {bracket.link_label} <span aria-hidden="true">↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </Button>
      </div>
    </Section>
  );
}

/**
 * One board of the class leaderboard after a post's bracket: the section
 * /learn/courses opens with (the header in the first cell, the replay beside
 * it from lg, the table under the header), on the board the post pins, and
 * "See the full leaderboard" out to the board's own page.
 */
export function PostLeaderboardSection({ board }: { board: PostBoard }) {
  return (
    <Section width="page" rule aria-labelledby="laps-title">
      <Leaderboard
        feature={{
          intro: (
            <SectionHeader
              id="laps-title"
              className="mb-0!"
              eyebrow={board.eyebrow ?? undefined}
              title={board.heading}
              lead={board.lead ?? undefined}
            />
          ),
          pin: board.pin,
        }}
      />
    </Section>
  );
}
