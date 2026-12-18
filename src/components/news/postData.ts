// Posts hosted on the site itself (/news/<slug>). public/data/posts.json is
// the index: one entry per post with its title, author, cover and the media
// its text shows. The text is a Markdown file beside it (public/data/posts/),
// kept as its author wrote it, so an update from the author is a file copy.

import { marked, type Token, type Tokens } from "marked";
import { fetchJson } from "../../lib/data";
import { readReplay, type BoardPin, type ReplayConfig } from "../race/leaderboardData";

/** One picture, clip or video the text shows, keyed in `Post.media` by the
 * path the Markdown names. Width and height are the file's own, so the page
 * holds its box before it loads. */
export type PostMedia = {
  /** image: a still. clip: a silent loop cut from a GIF, with our poster
   * frame. youtube: a video behind a click-to-play poster. */
  kind: "image" | "clip" | "youtube";
  width: number;
  height: number;
  /** clip: our poster frame. youtube: the thumbnail shown before a click. */
  poster?: string;
  /** youtube only. */
  video_id?: string;
  url?: string;
  /** Portrait or small media: capped narrow, and two in a row share a line. */
  size?: "narrow";
  /** false for a picture that carries its own ground (a diagram on white). */
  frame?: boolean;
  /** A screenshot whose detail is lost at column width: the picture links to
   * its full-size file. */
  zoom?: boolean;
  /** The figure sits on this side of the reading column and the text that
   * follows flows around it (from 640 px up; on a phone it takes its own
   * line). Written by the post writer, where it is a picture's default. */
  wrap?: "left" | "right";
  /** With `wrap`: the share of the reading column the figure takes, 0.25 to
   * 0.65 (WRAP_SPAN when absent). */
  span?: number;
};

/** A wrapped figure's share of the reading column when the post names none. */
export const WRAP_SPAN = 0.42;

export type PostFact = { label: string; value: string; href?: string | null };

/** A post that presents other posts: the roundup of a class, a race, a series. */
export type PostCollection = {
  /** Short name of the series, shown on the member posts' pages: "ESE 6150 final race". */
  name: string;
  /** Small line above the heading on the roundup page: "ESE 6150, Fall 2026". */
  eyebrow?: string | null;
  /** The section's h2 on the roundup page. */
  heading: string;
  /** One sentence under the heading. */
  lead?: string | null;
  /** The member posts, in display order. `kicker` is the short label of one member: "Team 3". */
  posts: { slug: string; kicker: string; blurb: string }[];
};

/** The board's own full-screen view of a race bracket, framed in a post. */
export type PostBracket = {
  eyebrow?: string | null;
  heading: string;
  lead?: string | null;
  /** Framed: the board's view, https only. */
  src: string;
  /** The same bracket on the board's own page, for the link under the frame. */
  href: string;
  link_label: string;
  /** The iframe's accessible name. */
  frame_title: string;
};

/** One board of the class leaderboard in a post: its top rows and the replay
 * (board, rows and replay as in courses.json catalog.leaderboard_heading). */
export type PostLeaderboard = {
  eyebrow?: string | null;
  heading: string;
  lead?: string | null;
  board: string;
  rows: number;
  replay: ReplayConfig;
};

export type Post = {
  slug: string;
  /** "Guest post": the breadcrumb and the card's kind. */
  label: string;
  title: string;
  /** The words of the title that carry the logo gradient (once per page). */
  title_accent?: string | null;
  /** ISO YYYY-MM-DD and the same date as cards write it. */
  date: string;
  date_display: string;
  author: { name: string; url?: string | null; role?: string | null; affiliation?: string | null };
  cover?: { src: string; width: number; height: number; alt: string; caption?: string | null } | null;
  /** The Markdown file, relative to public/data/. */
  body: string;
  /** The margin card: where the code is, the license. */
  facts?: PostFact[];
  /** The one solid button, at the end of the text. */
  cta?: { label: string; href: string } | null;
  credit?: string | null;
  media?: Record<string, PostMedia>;
  /** Where the text and every added fact come from; never rendered. */
  sources?: string | null;
  /** A roundup lists its member posts here; a member carries nothing (the
   * first post in file order that lists it is its roundup). Maintainers'
   * field: the post writer never writes it. */
  collection?: PostCollection | null;
  /** A race bracket, framed after the collection. Maintainers' field. */
  bracket?: PostBracket | null;
  /** A board of the class leaderboard, after the bracket. Maintainers' field. */
  leaderboard?: PostLeaderboard | null;
};

/** One member post as the roundup's cards and index and a member page's
 * series links show it: the roundup's own words (kicker, blurb) beside the
 * member's title, author and cover from its own entry. */
export type CollectionMember = {
  slug: string;
  kicker: string;
  blurb: string;
  title: string;
  author: string;
  cover: Post["cover"];
};

/** The series a member post belongs to: its roundup, every member in order,
 * and where this post sits among them. */
export type PostSeries = {
  name: string;
  roundup: string;
  members: CollectionMember[];
  index: number;
};

/**
 * The members of a collection that are in posts.json, in the collection's
 * order. A slug with no entry yet is skipped (posts are added one at a
 * time), and so is a repeat or the roundup itself.
 */
export function collectionMembers(collection: PostCollection, posts: Post[], self?: string): CollectionMember[] {
  const bySlug = new Map(posts.map((p) => [p.slug, p] as const));
  const seen = new Set<string>(self ? [self] : []);
  const members: CollectionMember[] = [];
  for (const entry of Array.isArray(collection.posts) ? collection.posts : []) {
    const post = bySlug.get(entry.slug);
    if (!post || seen.has(entry.slug)) continue;
    seen.add(entry.slug);
    members.push({
      slug: post.slug,
      kicker: entry.kicker,
      blurb: entry.blurb,
      title: post.title,
      author: post.author?.name ?? "",
      cover: post.cover ?? null,
    });
  }
  return members;
}

/** The series `slug` is a member of: the first other post in file order
 * whose collection lists it, or null. */
export function findSeries(slug: string, posts: Post[]): PostSeries | null {
  for (const roundup of posts) {
    if (!roundup.collection || roundup.slug === slug) continue;
    const members = collectionMembers(roundup.collection, posts, roundup.slug);
    const index = members.findIndex((m) => m.slug === slug);
    if (index >= 0) return { name: roundup.collection.name, roundup: roundup.slug, members, index };
  }
  return null;
}

const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const optText = (v: unknown): string | null => (isText(v) ? v : null);
const isHttps = (v: unknown): v is string => {
  if (!isText(v)) return false;
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};

/** A post's bracket as the page frames it, or null (nothing rendered) when a
 * text is missing or `src` or `href` is not an https address. */
export function readBracket(v: Post["bracket"] | unknown): PostBracket | null {
  if (typeof v !== "object" || v === null) return null;
  const b = v as Record<string, unknown>;
  if (!isText(b.heading) || !isText(b.link_label) || !isText(b.frame_title)) return null;
  if (!isHttps(b.src) || !isHttps(b.href)) return null;
  return {
    eyebrow: optText(b.eyebrow),
    heading: b.heading,
    lead: optText(b.lead),
    src: b.src,
    href: b.href,
    link_label: b.link_label,
    frame_title: b.frame_title,
  };
}

/** A post's board as the page shows it: the header's words and the pin it
 * lays over leaderboard.json. */
export type PostBoard = { eyebrow: string | null; heading: string; lead: string | null; pin: BoardPin };

/** A post's `leaderboard`, or null (nothing rendered) without a heading or a
 * board. A malformed replay means no replay; malformed posters, no posters
 * (readReplay). Rows as leaderboard.json's `limit`: 1 to 20. */
export function readPostLeaderboard(v: Post["leaderboard"] | unknown): PostBoard | null {
  if (typeof v !== "object" || v === null) return null;
  const l = v as Record<string, unknown>;
  if (!isText(l.heading) || !isText(l.board)) return null;
  const rows = typeof l.rows === "number" && Number.isFinite(l.rows) && l.rows >= 1 ? Math.min(Math.floor(l.rows), 20) : 5;
  return {
    eyebrow: optText(l.eyebrow),
    heading: l.heading,
    lead: optText(l.lead),
    pin: { board: l.board, rows, replay: readReplay(l.replay) },
  };
}

type PostsFile = { updated?: string; posts: Post[] };

/** How long the text file may take (the JSON loader has its own bound). */
const BODY_TIMEOUT_MS = 12000;

/**
 * A post and its text, with every post in the index (a roundup's members and
 * a member's neighbours come from it, at no extra request). `null` means no
 * post has that slug; a file that does not answer throws, so the page can
 * tell "not here" from "did not load".
 */
export async function loadPost(slug: string): Promise<{ post: Post; markdown: string; posts: Post[] } | null> {
  const base = import.meta.env.BASE_URL;
  const file = await fetchJson<PostsFile>(`${base}data/posts.json`);
  const posts = Array.isArray(file?.posts) ? file.posts : [];
  const post = posts.find((p) => p.slug === slug);
  if (!post) return null;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), BODY_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}data/${post.body}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`${post.body}: HTTP ${res.status}`);
    const markdown = await res.text();
    // A static host answers a missing file with the app's own index.html.
    if (/^\s*<!doctype html/i.test(markdown)) throw new Error(`${post.body}: not a text file`);
    return { post, markdown, posts };
  } finally {
    window.clearTimeout(timer);
  }
}

/** A figure in the text: the media the Markdown names, its alt text and the
 * caption line under it. */
export type PostFigure = {
  src: string;
  alt: string;
  caption: Token[] | null;
  media: PostMedia | undefined;
};

export type PostBlock =
  | { type: "heading"; depth: 2 | 3 | 4; id: string; tokens: Token[] }
  /** One figure, or two narrow ones sharing a line. */
  | { type: "figures"; items: PostFigure[] }
  | { type: "token"; token: Token };

export type ParsedPost = {
  blocks: PostBlock[];
  /** The h2 headings, for "On this page". */
  toc: { id: string; label: string }[];
  minutes: number;
};

const WORDS_PER_MINUTE = 220;

const slugify = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");

/** A heading's words as a reader sees them: the text of its inline tokens,
 * without the Markdown that marks them up (`heading.text` is the source
 * line, so an escaped character or a bold word would show its syntax in
 * "On this page"). */
const inlineText = (tokens: Token[] | undefined): string =>
  (tokens ?? [])
    .map((t) => {
      const kids = (t as { tokens?: Token[] }).tokens;
      if (kids && kids.length > 0) return inlineText(kids);
      return t.type === "br" ? " " : ((t as { text?: string }).text ?? "");
    })
    .join("");

const soleChild = (token: Token | undefined, type: string): Token | null => {
  if (!token || token.type !== "paragraph") return null;
  const kids = (token as Tokens.Paragraph).tokens;
  return kids.length === 1 && kids[0].type === type ? kids[0] : null;
};

/**
 * The text as the page lays it out. Three things Markdown has no word for:
 * a paragraph that is only an image is a figure, and an italic line right
 * under it is that figure's caption (the way the author's README reads on
 * GitHub); two narrow figures in a row share a line; every heading gets an
 * id so "On this page" can point at it.
 */
export function parsePost(markdown: string, media: Record<string, PostMedia> = {}): ParsedPost {
  const tokens = marked.lexer(markdown).filter((t) => t.type !== "space");
  const blocks: PostBlock[] = [];
  const toc: ParsedPost["toc"] = [];
  const used = new Set<string>();

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.type === "heading") {
      const heading = token as Tokens.Heading;
      const label = inlineText(heading.tokens).trim() || heading.text;
      const base = slugify(label) || "section";
      let id = base;
      for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
      used.add(id);
      // The page's h1 is the title, so a stray "# " in the text is an h2.
      const depth = Math.min(Math.max(heading.depth, 2), 4) as 2 | 3 | 4;
      if (depth === 2) toc.push({ id, label });
      blocks.push({ type: "heading", depth, id, tokens: heading.tokens });
      continue;
    }
    const image = soleChild(token, "image") as Tokens.Image | null;
    if (image) {
      const caption = soleChild(tokens[i + 1], "em") as Tokens.Em | null;
      if (caption) i += 1;
      const figure: PostFigure = {
        src: image.href,
        alt: image.text,
        caption: caption ? caption.tokens : null,
        media: media[image.href],
      };
      const last = blocks[blocks.length - 1];
      // A figure the text wraps around is never half of a pair.
      const narrow = figure.media?.size === "narrow" && !figure.media.wrap;
      if (narrow && last?.type === "figures" && last.items.length === 1 && last.items[0].media?.size === "narrow") {
        last.items.push(figure);
      } else {
        blocks.push({ type: "figures", items: [figure] });
      }
      continue;
    }
    blocks.push({ type: "token", token });
  }

  const words = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\]\([^)]*\)/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return { blocks, toc, minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)) };
}
