import { useState, type FocusEvent } from "react";
import { Link } from "react-router-dom";
import Section from "../ui/Section";
import SectionHeader from "../ui/SectionHeader";
import Marquee from "../ui/Marquee";
import PauseToggle from "../ui/PauseToggle";
import NewsAnchor from "./NewsAnchor";
import { ArrowTitle, FRAME, TITLE_LINK, TITLE_TAP } from "./NewsCard";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { LINK, TAP } from "../learn/learnStyles";
import type { CollectionMember, PostCollection, PostSeries } from "./postData";

/** The landing's "From the community" strip: its card width (320 under md,
 * 360 from md) and its speed, twelve cards a loop in 70 s under md and 110 s
 * from md, so a loop of n cards takes n times as long per card. */
const STRIP_CARD = "w-[20rem] shrink-0 md:w-[22.5rem]";
const SECONDS_PER_CARD = 70 / 12;
const SECONDS_PER_CARD_MD = 110 / 12;
/** Fewer cards than this do not fill a wide screen twice: the row holds still. */
const MIN_LOOP = 6;
/** Space between two rows: the cards' own gap. */
const ROW_GAP = "gap-5 md:gap-6";

/** The community strip's full-bleed band, out to the screen's edges. */
const BLEED = "relative left-1/2 w-screen -translate-x-1/2";
/** Its static row (CommunityJoin, reduced motion): the first card on the
 * page's left edge, the rest out to the screen's edge, snapping to cards. */
const ROW =
  "flex snap-x snap-mandatory gap-5 overflow-x-auto px-[max(1.5rem,calc((100vw-var(--container-page))/2+1.5rem))] pb-4 [scroll-padding-inline:max(1.5rem,calc((100vw-var(--container-page))/2+1.5rem))] md:gap-6";

const EYEBROW = "font-mono text-eyebrow uppercase tracking-[0.14em] text-text-muted";

const postPath = (slug: string) => `/news/${slug}`;
const countPosts = (n: number) => `${n} ${n === 1 ? "post" : "posts"}`;

/**
 * One member in the strip, in the /news card's language (NewsCard's frame,
 * headline and arrow): its cover, kicker, title, the roundup's blurb and the
 * author. A member without a cover gets a tinted 16:10 tile with its kicker,
 * so the row keeps one picture line. Assistive tech meets one link, the
 * headline; a marquee clone takes it out of the tab order (Marquee hides the
 * clone from assistive tech and keeps it live for the pointer).
 */
function CollectionCard({
  member,
  clone = false,
  moving = false,
}: {
  member: CollectionMember;
  clone?: boolean;
  moving?: boolean;
}) {
  const to = postPath(member.slug);
  const cover = member.cover;
  return (
    // self-stretch: the marquee track centres its items; every card of the
    // row takes the tallest one's height instead.
    <article className={`flex self-stretch ${STRIP_CARD}`}>
      <div className={`${FRAME} w-full bg-paper-50`}>
        <NewsAnchor
          href={to}
          tabIndex={-1}
          aria-hidden="true"
          className="block aspect-[16/10] overflow-hidden border-b border-ink-950/10 bg-paper-100"
        >
          {cover ? (
            <img
              src={cover.src}
              alt=""
              width={cover.width}
              height={cover.height}
              /* Not lazy in the moving strip: a lazy image inside the marquee
                 never loads (CommunityJoin). */
              loading={moving ? "eager" : "lazy"}
              fetchPriority={moving ? "low" : "auto"}
              decoding="async"
              className="block h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full items-end p-6 font-mono text-display-m text-text-muted">
              {member.kicker}
            </span>
          )}
        </NewsAnchor>
        <div className="flex flex-1 flex-col gap-3 p-6">
          <p className="font-mono text-small text-text-muted">{member.kicker}</p>
          <h3 className="font-display font-semibold leading-snug text-text-strong">
            <NewsAnchor
              href={to}
              tabIndex={clone ? -1 : undefined}
              className={`${TITLE_LINK} ${TITLE_TAP} group-hover:underline`}
            >
              <ArrowTitle title={member.title} here />
            </NewsAnchor>
          </h3>
          {member.blurb && <p className="text-small text-text-body">{member.blurb}</p>}
          {member.author && (
            <p className="mt-auto pt-3 font-mono text-eyebrow leading-relaxed tracking-normal text-text-body">
              {member.author}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Keyboard focus on a card the loop has carried out of the window: the
 * strip already holds still (index.css), and this seeks both tracks of the
 * focused card's row alike so the card sits in view. A reversed row plays
 * the keyframe backwards, so its time is mirrored. Focus scrolling cannot do
 * it: the strip only clips, and a card moved off to its side is not
 * scrollable to.
 */
function revealFocused(e: FocusEvent<HTMLDivElement>) {
  const target = e.target as HTMLElement;
  const strip = target.closest<HTMLElement>(".rr-marquee");
  if (!strip || !target.matches(":focus-visible")) return;
  requestAnimationFrame(() => {
    const card = target.closest("article");
    const track = card?.parentElement;
    if (!card || !track?.classList.contains("rr-marquee-track")) return;
    strip.scrollLeft = 0;
    const box = strip.getBoundingClientRect();
    const rect = card.getBoundingClientRect();
    if (rect.left >= box.left && rect.right <= box.right) return;
    // The card's place in its track with the loop at its start, and the share
    // of the loop (half the track: the items, then their clones) that brings
    // it to the middle of the window.
    const offset = rect.left - track.getBoundingClientRect().left;
    const share = (offset + rect.width / 2 - box.width / 2) / (track.offsetWidth / 2);
    const at = Math.min(Math.max(share, 0), 0.999);
    for (const t of strip.querySelectorAll<HTMLElement>(".rr-marquee-track")) {
      for (const anim of t.getAnimations()) {
        const timing = anim.effect?.getComputedTiming();
        const duration = Number(timing?.duration) || 0;
        // Reverse: translateX = -50% x (1 - progress). The full duration
        // would land on the next loop's start, the clones' place, so stop a
        // millisecond short.
        anim.currentTime =
          timing?.direction === "reverse" ? Math.min((1 - at) * duration, duration - 1) : at * duration;
      }
    }
  });
}

type CollectionProps = { collection: PostCollection; members: CollectionMember[] };

/** The strip's rows in collection order: the first half, then the rest,
 * once each half fills a loop on its own; else one row. */
function stripRows(members: CollectionMember[]) {
  const half = Math.ceil(members.length / 2);
  if (members.length - half < MIN_LOOP) return [{ start: 0, items: members }];
  return [
    { start: 0, items: members.slice(0, half) },
    { start: half, items: members.slice(half) },
  ];
}

/**
 * A roundup's posts, between its text and "Written by": the header, then the
 * members as the landing's community strip runs them (a full-bleed loop at
 * that strip's speed; from 12 members two rows, the first half traveling
 * left and the rest right, as the landing's highlight reel; hover, keyboard
 * focus and, on touch screens, a Pause control hold every row; the same rows
 * as rows the reader swipes under reduced motion, or one still row when
 * there are too few to loop), then the complete index in order, which never
 * moves: the one list a keyboard or screen-reader user, or anyone who will
 * not wait for the strip, reads every post from.
 */
export default function PostCollectionSection({ collection, members }: CollectionProps) {
  const reduced = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const n = members.length;
  if (n === 0) return null;
  const moving = !reduced && n >= MIN_LOOP;
  const strip = stripRows(members);
  const two = strip.length > 1;
  const rowLabel = (start: number, count: number) =>
    two ? `${collection.heading}: posts ${start + 1} to ${start + count}` : collection.heading;
  // The index fills its first column, then the second (from lg).
  const rows = Math.ceil(n / 2);

  return (
    <Section width="page" rule id="posts" aria-labelledby="posts-title" className="scroll-mt-nav">
      <SectionHeader
        id="posts-title"
        eyebrow={collection.eyebrow ?? undefined}
        title={collection.heading}
        lead={collection.lead ?? undefined}
        action={
          moving ? (
            <PauseToggle paused={paused} onToggle={() => setPaused((v) => !v)} controls="posts-strip" />
          ) : undefined
        }
      />
      {moving ? (
        <div
          id="posts-strip"
          data-marquee-paused={paused || undefined}
          onFocus={revealFocused}
          className={two ? `${BLEED} rr-marquee-group flex flex-col ${ROW_GAP}` : BLEED}
        >
          {/* The second row travels the other way; its cards still read
              left to right. */}
          {strip.map(({ start, items }, r) => (
            <Marquee
              key={start}
              label={rowLabel(start, items.length)}
              duration={items.length * SECONDS_PER_CARD}
              durationMd={items.length * SECONDS_PER_CARD_MD}
              direction={r === 1 ? "reverse" : "normal"}
              gap="gap-5 pr-5 md:gap-6 md:pr-6"
            >
              {({ clone }) =>
                items.map((m) => <CollectionCard key={m.slug} member={m} clone={clone} moving />)
              }
            </Marquee>
          ))}
        </div>
      ) : two ? (
        // pb-4 under each row (its scrollbar's room) plus this gap makes the
        // cards' own gap between the rows.
        <div className={`${BLEED} flex flex-col gap-1 md:gap-2`}>
          {strip.map(({ start, items }) => (
            <ul key={start} aria-label={rowLabel(start, items.length)} className={ROW}>
              {items.map((m) => (
                <li key={m.slug} className="flex shrink-0 snap-start">
                  <CollectionCard member={m} />
                </li>
              ))}
            </ul>
          ))}
        </div>
      ) : (
        <ul
          aria-label={collection.heading}
          className={`${BLEED} ${ROW}`}
        >
          {members.map((m) => (
            <li key={m.slug} className="flex shrink-0 snap-start">
              <CollectionCard member={m} />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-12 desktop:mt-16">
        <h3 id="posts-index" className={EYEBROW}>
          All {countPosts(n)}
        </h3>
        <ol
          aria-labelledby="posts-index"
          className="mt-4 lg:grid lg:grid-flow-col lg:grid-cols-2 lg:gap-x-12"
          style={{ gridTemplateRows: `repeat(${rows}, auto)` }}
        >
          {members.map((m, i) => (
            <li
              key={m.slug}
              className={`grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 border-t border-ink-950/10 py-4 sm:grid-cols-[2rem_6rem_minmax(0,1fr)] ${
                i === n - 1 ? "border-b" : i === rows - 1 ? "lg:border-b" : ""
              }`}
            >
              <span aria-hidden="true" className="pt-0.5 font-mono text-small tabular-nums text-text-muted">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="col-start-2 pt-0.5 font-mono text-small text-text-muted sm:col-start-auto">
                {m.kicker}
              </span>
              <p className="col-start-2 mt-1 min-w-0 sm:col-start-auto sm:mt-0">
                <NewsAnchor
                  href={postPath(m.slug)}
                  className={`font-display text-body font-semibold leading-snug ${LINK} ${TAP}`}
                >
                  {m.title}
                </NewsAnchor>
                {m.author && <span className="mt-1 block text-small text-text-muted">{m.author}</span>}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 text-text-strong transition-transform duration-[var(--duration-fast)] motion-reduce:transition-none ${
        back ? "group-hover:-translate-x-0.5" : "group-hover:translate-x-0.5"
      }`}
    >
      {back ? <path d="M13 8H3M7 4L3 8l4 4" /> : <path d="M3 8h10M9 4l4 4-4 4" />}
    </svg>
  );
}

function SeriesLink({ member, back = false }: { member: CollectionMember; back?: boolean }) {
  return (
    <Link
      to={postPath(member.slug)}
      className={`group flex h-full items-center gap-4 rounded-card border border-ink-950/10 p-5 transition-colors duration-[var(--duration-fast)] hover:border-ink-950/30 ${
        back ? "" : "flex-row-reverse md:text-right"
      }`}
    >
      <Arrow back={back} />
      <span className="min-w-0 flex-1">
        <span className="block font-mono text-small text-text-muted">
          <span className="sr-only">{back ? "Previous: " : "Next: "}</span>
          {member.kicker}
        </span>
        <span className="mt-1 block font-display text-body font-semibold leading-snug text-text-strong underline decoration-ink-950/25 underline-offset-4 group-hover:decoration-rr-violet group-hover:decoration-2">
          {member.title}
        </span>
      </span>
    </Link>
  );
}

/**
 * A member post's way through its series, between its text and "Written
 * by": the previous member, every post on the roundup, the next member. It
 * wraps around, so the last member's next is the first.
 */
export function SeriesNav({ series }: { series: PostSeries }) {
  const { members, index, name, roundup } = series;
  const n = members.length;
  const prev = members[(index - 1 + n) % n];
  const next = members[(index + 1) % n];
  return (
    <Section width="page" rule tight>
      <nav aria-label={`More from ${name}`}>
        <ul className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-6">
          {n > 1 && (
            <li>
              <SeriesLink member={prev} back />
            </li>
          )}
          <li className="flex items-center justify-center md:col-start-2">
            <Link
              to={`${postPath(roundup)}#posts`}
              className={`inline-flex min-h-11 items-center px-2 font-mono text-small ${LINK}`}
            >
              All {countPosts(n)}
            </Link>
          </li>
          {n > 1 && (
            <li>
              <SeriesLink member={next} />
            </li>
          )}
        </ul>
      </nav>
    </Section>
  );
}
