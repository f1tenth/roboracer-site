import { useId, useState } from "react";
import { Link } from "react-router-dom";
import FaqList from "../learn/FaqList";
import type { Going3DFile } from "../../lib/data";

type Race = Going3DFile["race"];

const EXTERNAL = { target: "_blank", rel: "noopener noreferrer" } as const;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-on-ink";

/** One link out: a router Link inside the SPA, an anchor for the static simulator page,
 * an in-page hash or an outside address. */
function Out({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  if (href.startsWith("/") && !href.startsWith("/sim")) return <Link to={href} className={className}>{children}</Link>;
  const outside = /^https?:/.test(href);
  return (
    <a href={href} className={className} {...(outside ? EXTERNAL : {})}>
      {children}
    </a>
  );
}

/** The steps to the race on a vertical bar: an outlined track runs through the circles, filled
 * cyan as far as the step we have reached, and that step's circle is the solid one with a halo.
 * Later steps are open rings. */
export function RoadCard({ road }: { road: NonNullable<Race["road"]> }) {
  const here = road.steps.reduce((n, s, i) => (s.done ? i : n), -1);
  return (
    <section aria-label={road.title} className="rounded-card border border-text-on-ink/10 bg-ink-900/80 p-6 backdrop-blur-sm">
      <h3 className="font-mono text-small uppercase tracking-[0.12em] text-text-on-ink-muted">{road.title}</h3>
      <ol className="mt-5">
        {road.steps.map((s, i) => {
          const last = i === road.steps.length - 1;
          const reached = i < here; // the bar below this step is filled when the next step is done too
          return (
            <li key={s.label} className="relative flex items-start gap-5 pb-7 last:pb-0">
              {!last && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[8px] top-3 h-full w-[6px] rounded-full border ${
                    reached ? "border-rr-cyan bg-rr-cyan" : "border-text-on-ink/25"
                  }`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative z-10 mt-0.5 h-[22px] w-[22px] shrink-0 rounded-full ${
                  s.done
                    ? `bg-rr-cyan ${i === here ? "ring-4 ring-rr-cyan/25" : ""}`
                    : "border-2 border-text-on-ink/30 bg-ink-900"
                }`}
              />
              <div className="min-w-0">
                <p className="font-display text-lead font-semibold text-text-on-ink">
                  {s.label}
                  <span className="sr-only">{i === here ? " (we are here)" : s.done ? " (done)" : " (upcoming)"}</span>
                </p>
                <p className={`mt-0.5 text-small ${s.done ? "text-rr-cyan" : "text-text-on-ink-muted"}`}>{s.note}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** One accent per card, all from the brand family: cyan, violet (lifted to read on ink), magenta. */
const ACCENTS = [
  "var(--color-rr-cyan)",
  "color-mix(in oklab, var(--color-rr-violet) 55%, white)",
  "var(--color-rr-magenta-bright)",
];

/** "New for 3D racing": the three pieces of the platform as a panel on the ink, each card with its own accent
 * (a lit top edge, a tinted wash, a coloured link), so the three read as three. */
export function PlatformPanel({ panel }: { panel: NonNullable<Race["platform"]> }) {
  return (
    <section
      aria-label={panel.title}
      className="rounded-card border border-text-on-ink/10 bg-text-on-ink/[0.03] p-6 md:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-display-s font-semibold text-text-on-ink">{panel.title}</h3>
        <span className="rounded-pill bg-text-on-ink/10 px-3 py-1 font-mono text-small text-rr-cyan">{panel.tag}</span>
      </div>
      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {panel.items.map((it, i) => (
          <li
            key={it.title}
            style={{ "--acc": ACCENTS[i % ACCENTS.length] } as React.CSSProperties}
            className="relative flex flex-col overflow-hidden rounded-card border border-text-on-ink/10 bg-[linear-gradient(160deg,color-mix(in_oklab,var(--acc)_20%,transparent)_0%,color-mix(in_oklab,var(--acc)_4%,transparent)_55%,transparent_100%)] bg-ink-900 p-6 transition-colors duration-[var(--duration-fast)] hover:border-[color-mix(in_oklab,var(--acc)_60%,transparent)]"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[var(--acc)]" />
            <h4 className="font-display text-lead font-semibold text-text-on-ink">{it.title}</h4>
            <p className="mt-3 text-body text-text-on-ink-muted">{it.body}</p>
            <Out
              href={it.link.href}
              className={`mt-auto pt-5 text-body font-semibold text-[var(--acc)] underline-offset-4 hover:underline ${FOCUS}`}
            >
              {it.link.label} <span aria-hidden="true">→</span>
            </Out>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The band under the platform panel: a line and an FAQ button that opens the answers inside the band. */
export function FaqBand({ band, faq, email }: { band: NonNullable<Race["faq_band"]>; faq: NonNullable<Race["faq"]>; email: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section aria-label={band.title} className="rounded-card border border-text-on-ink/10 bg-text-on-ink/[0.04] p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div>
          <h3 className="font-display text-lead font-semibold text-text-on-ink">{band.title}</h3>
          <p className="mt-1 text-body text-text-on-ink-muted">{band.body}</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex min-h-12 cursor-pointer items-center rounded-pill border border-text-on-ink/40 px-7 font-semibold text-text-on-ink transition-colors duration-[var(--duration-fast)] hover:border-text-on-ink ${FOCUS}`}
        >
          FAQ <span aria-hidden="true" className="ml-2">{open ? "−" : "+"}</span>
        </button>
      </div>
      <div id={id} hidden={!open} className="mt-6">
        <FaqList items={faq} email={email} on="ink" />
      </div>
    </section>
  );
}
