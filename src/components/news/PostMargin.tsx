import { useMediaQuery } from "../../lib/motion";
import { YouTubeLoop } from "../ui/YouTubeFacade";
import { LINK } from "../learn/learnStyles";
import NewsAnchor from "./NewsAnchor";
import { Clip } from "./PostBody";
import type { PostMargin } from "./postData";

/** Tailwind's xl, where PostArticle gives the text its two margins. */
const WIDE_QUERY = "(min-width: 80rem)";
const FRAME = "overflow-hidden rounded-media border border-ink-950/10";

/**
 * A post's `margin`: one clip or video in the left margin, level with the
 * first line of the text, and under it, when the post names one, a picture
 * whose caption links to its full-size file. It mounts on a wide screen
 * only, so a phone never fetches the poster, the player or the picture. Both kinds start by themselves while on
 * screen, muted, hold still off screen and under reduced motion wait for the
 * reader (Clip, YouTubeLoop). The caption says where it comes from and links
 * there.
 */
export default function PostMarginMedia({ margin }: { margin: PostMargin }) {
  const wide = useMediaQuery(WIDE_QUERY);
  if (!wide) return null;
  // Spans, not paragraphs: the clip puts its caption in a figcaption's span.
  const words = (margin.caption || margin.link) && (
    <span className="mt-1 block font-sans text-small text-text-body">
      {margin.caption}
      {margin.caption && margin.link && " "}
      {margin.link && (
        <NewsAnchor href={margin.link.href} className={`${LINK} whitespace-nowrap`}>
          {margin.link.label}
        </NewsAnchor>
      )}
    </span>
  );
  const caption = (
    <>
      {margin.eyebrow && (
        <span className="block font-mono text-eyebrow tracking-normal text-text-muted">{margin.eyebrow}</span>
      )}
      {words}
    </>
  );
  const media = { kind: margin.kind, width: margin.width, height: margin.height, poster: margin.poster } as const;
  return (
    <aside aria-label={margin.title} className="w-full self-start xl:col-start-1 xl:row-start-1">
      {margin.kind === "youtube" && margin.video_id ? (
        <YouTubeLoop
          className={FRAME}
          videoId={margin.video_id}
          title={margin.title}
          url={margin.src}
          poster={{ src: margin.poster, width: margin.width, height: margin.height }}
          aspect={`${margin.width} / ${margin.height}`}
          caption={caption}
        />
      ) : (
        <figure>
          <Clip figure={{ src: margin.src, alt: margin.title, caption: null, media }} media={media} caption={caption} />
        </figure>
      )}
      {margin.photo && (
        <figure className="mt-6">
          <img
            src={margin.photo.src}
            alt={margin.photo.alt}
            width={margin.photo.width}
            height={margin.photo.height}
            loading="lazy"
            decoding="async"
            className={`${FRAME} block h-auto w-full bg-paper-100`}
          />
          {(margin.photo.caption || margin.photo.full) && (
            <figcaption className="mt-3 font-mono text-small text-text-muted">
              {margin.photo.caption}
              {margin.photo.caption && margin.photo.full && " "}
              {margin.photo.full && (
                <a href={margin.photo.full} target="_blank" rel="noopener noreferrer" className={`${LINK} whitespace-nowrap`}>
                  Open full size
                </a>
              )}
            </figcaption>
          )}
        </figure>
      )}
    </aside>
  );
}
