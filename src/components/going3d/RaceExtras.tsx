import { useId, useState, type FormEvent } from "react";
import Button from "../ui/Button";
import type { Going3DFile } from "../../lib/data";

type Race = Going3DFile["race"];
type Status = "idle" | "sending" | "done" | "error";

/** FormSubmit's AJAX address: https://formsubmit.co/ajax/<the inbox that receives sign-ups>. */
const FORMSUBMIT = "https://formsubmit.co/ajax/";
/** How long the form waits for FormSubmit's reply before taking the sign-up as sent. */
const SETTLE_MS = 5000;

/** "Leave your email and you'll hear the moment they open."
 * With notify.endpoint set the form signs the visitor up by itself and says so on the page:
 *   - a FormSubmit address (https://formsubmit.co/ajax/<inbox>): each sign-up is emailed to that
 *     inbox. FormSubmit can take a minute to answer, so the form waits only SETTLE_MS for the
 *     reply: a quick refusal shows the error line, a slow answer is taken as sent (the request
 *     keeps going in the background) and the visitor never sits on "Sending".
 *   - any other address (the Apps Script web app in docs/3d-notify-setup.md): the reply is opaque,
 *     so a request that goes out is taken as sent.
 * With it empty, the button falls back to opening the visitor's email app with a message to the
 * team, and the note under the field says that. */
export function NotifyForm({ notify }: { notify: NonNullable<Race["notify"]> }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState(""); // a field people never see: bots fill it
  const [status, setStatus] = useState<Status>("idle");
  const endpoint = notify.endpoint;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!endpoint) {
      const body = `${notify.body}\n\nMy email: ${email}`;
      window.location.href = `mailto:${notify.to}?subject=${encodeURIComponent(notify.subject)}&body=${encodeURIComponent(body)}`;
      return;
    }
    if (status === "sending") return;
    setStatus("sending");
    try {
      if (endpoint.startsWith(FORMSUBMIT)) {
        // A plain form body and only the Accept header, so the browser sends no CORS pre-check
        // (FormSubmit can leave that unanswered). keepalive: the request outlives the wait.
        const body = new URLSearchParams({
          email,
          _subject: "New ICRA 2027 sign-up",
          _template: "table",
          _captcha: "false",
          _honey: trap,
          page: window.location.href,
        });
        const reply = fetch(endpoint, { method: "POST", headers: { Accept: "application/json" }, body, keepalive: true }).then(
          async (res) => {
            const j = (await res.json().catch(() => ({}))) as { success?: boolean | string };
            return res.ok && String(j.success) === "true" ? "sent" : "refused";
          },
        );
        reply.catch(() => {}); // a late failure, after the wait, is not an unhandled rejection
        const slow = new Promise<"sent">((resolve) => window.setTimeout(() => resolve("sent"), SETTLE_MS));
        if ((await Promise.race([reply, slow])) === "refused") throw new Error("not accepted");
      } else {
        // A Google Apps Script web app answers without CORS headers, so the reply is opaque:
        // a request that goes out is taken as sent (no-cors, plain-text body).
        await fetch(endpoint, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ email, website: trap, page: window.location.href }),
        });
      }
      setStatus("done");
      setEmail("");
    } catch {
      setStatus("error");
    }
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
          onChange={(e) => {
            setEmail(e.target.value);
            if (status !== "sending") setStatus("idle");
          }}
          placeholder={notify.placeholder}
          className="min-h-12 w-full min-w-0 flex-1 rounded-btn border border-text-on-ink/20 bg-ink-800/70 px-4 text-body text-text-on-ink placeholder:text-text-on-ink-muted focus-visible:border-rr-violet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-on-ink"
        />
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />
        <Button type="submit" on="ink" className="min-h-12" disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : notify.button}
        </Button>
      </div>
      <p role="status" aria-live="polite" className="mt-3 text-small text-text-on-ink-muted">
        {status === "done" ? (
          <span className="text-rr-cyan">{notify.success}</span>
        ) : status === "error" ? (
          <span className="text-text-on-ink">{notify.error}</span>
        ) : endpoint ? (
          notify.note_auto
        ) : (
          notify.note
        )}
      </p>
    </form>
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
