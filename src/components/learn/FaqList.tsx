import type { Faq } from "../../lib/data";
import LearnLink, { FoldChevron, WithEmail } from "./LearnLink";
import { FOLD_SUMMARY, FOLD_SUMMARY_INK } from "./learnStyles";

type FaqListProps = {
  items: Faq[];
  /** The contact address: named in some answers, linked where it appears. */
  email: string;
  /** Each question as its own card (the course page's Logistics tab): a
   * hairline box that warms to violet on hover and stays violet while open.
   * Off, the ruled list /learn/teach has always used. */
  cards?: boolean;
  /** The ground the ruled list sits on: "ink" for /3d's race section. Cards
   * are paper only (no bordered panels on ink). */
  on?: "paper" | "ink";
  /** The first question starts open (the ruled list only). */
  openFirst?: boolean;
};

/** The answer, then its link if it has one, read as the answer's last
 * sentence ("... Tell us on Slack"). */
function Answer({ f, email, on }: { f: Faq; email: string; on: "paper" | "ink" }) {
  return (
    <>
      <WithEmail text={f.a} email={email} />
      {f.link && (
        <>
          {" "}
          <LearnLink href={f.link.href} on={on}>
            {f.link.label}
          </LearnLink>
        </>
      )}
    </>
  );
}

/**
 * Questions as native <details> (the /research fold): each opens from the
 * keyboard and without JavaScript, find-in-page reaches a closed answer, and
 * a screen reader announces it expanded or collapsed. `note` fields are
 * questions for Cedric and never render.
 */
export default function FaqList({ items, email, cards = false, on = "paper", openFirst = false }: FaqListProps) {
  if (cards) {
    return (
      <div className="flex flex-col gap-3">
        {items.map((f) => (
          <details
            key={f.id}
            className="group rounded-card border border-ink-950/10 bg-paper-50 px-5 transition-[border-color,background-color,box-shadow] duration-[var(--duration-fast)] hover:border-rr-violet/40 hover:shadow-card open:border-rr-violet/60 open:bg-rr-violet/[0.04] motion-reduce:transition-none"
          >
            <summary className={`${FOLD_SUMMARY} items-center justify-between py-4`}>
              <span className="max-w-[60ch] font-display text-lead font-semibold">{f.q}</span>
              <span className="text-rr-violet">
                <FoldChevron />
              </span>
            </summary>
            <p className="max-w-[62ch] pb-5 text-body text-text-body">
              <Answer f={f} email={email} on="paper" />
            </p>
          </details>
        ))}
      </div>
    );
  }
  const ink = on === "ink";
  const rule = ink ? "border-text-on-ink/15" : "border-ink-950/10";
  return (
    <div className={`border-t ${rule}`}>
      {items.map((f, i) => (
        <details key={f.id} open={openFirst && i === 0 ? true : undefined} className={`group border-b ${rule}`}>
          <summary className={`${ink ? FOLD_SUMMARY_INK : FOLD_SUMMARY} justify-between`}>
            <span className="max-w-[60ch] font-display text-lead font-semibold">{f.q}</span>
            <FoldChevron />
          </summary>
          <p className={`max-w-[62ch] pb-6 text-body ${ink ? "text-text-on-ink-muted" : "text-text-body"}`}>
            <Answer f={f} email={email} on={on} />
          </p>
        </details>
      ))}
    </div>
  );
}
