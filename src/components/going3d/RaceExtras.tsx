import { useId, useState, type FormEvent } from "react";
import Button from "../ui/Button";
import type { Going3DFile } from "../../lib/data";

type Race = Going3DFile["race"];

/** "Leave your email and you'll hear the moment they open." There is no mailing-list service
 * behind the site, so the button opens the visitor's own email app with a message to the team,
 * their address in it; the note under the field says so. */
export function NotifyForm({ notify }: { notify: NonNullable<Race["notify"]> }) {
  const id = useId();
  const [email, setEmail] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = `${notify.body}\n\nMy email: ${email}`;
    window.location.href = `mailto:${notify.to}?subject=${encodeURIComponent(notify.subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <form onSubmit={submit} className="max-w-[34rem]">
      <label htmlFor={id} className="sr-only">
        {notify.label}
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={id}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={notify.placeholder}
          className="min-h-12 w-full min-w-0 flex-1 rounded-btn border border-text-on-ink/20 bg-ink-800/70 px-4 text-body text-text-on-ink placeholder:text-text-on-ink-muted focus-visible:border-rr-violet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-on-ink"
        />
        <Button type="submit" on="ink" className="min-h-12">
          {notify.button}
        </Button>
      </div>
      <p className="mt-3 text-small text-text-on-ink-muted">{notify.note}</p>
    </form>
  );
}

/** The four steps to the race. Done steps carry the cyan dot; the rest are open rings. */
export function RoadCard({ road }: { road: NonNullable<Race["road"]> }) {
  return (
    <section aria-label={road.title} className="rounded-card border border-text-on-ink/10 bg-ink-900/80 p-6 backdrop-blur-sm">
      <h3 className="font-mono text-small uppercase tracking-[0.12em] text-text-on-ink-muted">{road.title}</h3>
      <ol className="mt-4">
        {road.steps.map((s, i) => (
          <li key={s.label} className={`flex items-start gap-4 py-3.5 ${i > 0 ? "border-t border-text-on-ink/10" : ""}`}>
            <span
              aria-hidden="true"
              className={`mt-1 h-5 w-5 shrink-0 rounded-full ${s.done ? "bg-rr-cyan" : "border-2 border-text-on-ink/30"}`}
            />
            <div className="min-w-0">
              <p className="font-display text-lead font-semibold text-text-on-ink">
                {s.label}
                <span className="sr-only">{s.done ? " (done)" : " (upcoming)"}</span>
              </p>
              <p className={`mt-0.5 text-small ${s.done ? "text-rr-cyan" : "text-text-on-ink-muted"}`}>{s.note}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A call to start training now: a plain link to the simulator page, which is a static page
 * outside the router, so an ordinary anchor. */
export function TrainCard({ train }: { train: NonNullable<Race["train"]> }) {
  return (
    <a
      href={train.href}
      className="group flex items-center justify-between gap-4 rounded-card border border-text-on-ink/10 bg-linear-to-br from-rr-cyan/15 via-ink-900/80 to-rr-magenta/25 p-6 backdrop-blur-sm transition-colors duration-[var(--duration-fast)] hover:border-text-on-ink/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-on-ink"
    >
      <span>
        <span className="block font-display text-lead font-semibold text-text-on-ink">{train.title}</span>
        <span className="mt-1 block max-w-[28ch] text-small text-text-on-ink-muted">{train.body}</span>
      </span>
      <span aria-hidden="true" className="text-lead text-text-on-ink transition-transform duration-[var(--duration-fast)] group-hover:translate-x-1 motion-reduce:transition-none">
        →
      </span>
    </a>
  );
}
