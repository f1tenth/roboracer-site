// The sim page's hero scene: the /3d track opens flat, rises into 3D by itself, and the cars keep racing.
// @ts-expect-error: exported at bundle time by scripts/build-sim-hero.mjs
import { draw, stepTraffic, startingTraffic, STILL_CARS, OPEN } from "../src/components/going3d/TerrainScene";

const stage = document.querySelector<HTMLElement>(".hero .stage");
if (stage) {
  const [under, over] = Array.from(stage.querySelectorAll("canvas"));
  const toggle = document.querySelector<HTMLButtonElement>(".track-toggle");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const traffic = startingTraffic();
  const RISE = 3.2; // seconds from the flat track to full 3D
  const WAIT = 0.5;
  let clock = 0, last = 0, frame = 0, paused = still.matches, visible = true;

  const progress = () => {
    if (still.matches) return 1;
    const t = Math.max(0, Math.min(1, (clock - WAIT) / RISE));
    return OPEN + (1 - OPEN) * (t * t * (3 - 2 * t));
  };
  const paint = () => draw(over, progress(), still.matches && !clock ? STILL_CARS : traffic.cars, under);
  const running = () => visible && !paused && !document.hidden;
  const label = () => {
    if (!toggle) return;
    toggle.textContent = paused ? "▶ Play" : "❚❚ Pause";
    toggle.setAttribute("aria-label", paused ? "Play the track animation" : "Pause the track animation");
  };
  const tick = (now: number) => {
    frame = 0;
    if (!running()) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    stepTraffic(traffic, dt);
    paint();
    frame = requestAnimationFrame(tick);
  };
  const go = () => {
    if (running() && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  // A changed size needs a changed progress key or the track canvas is not repainted: the size is part of it.
  // Wide screens: the words sit on the left, so the scene sits lower and to the right of them.
  const wide = window.matchMedia("(min-width: 1101px)");
  const place = () => {
    const g = globalThis as { simOx?: number; simOy?: number; simScale?: number };
    g.simScale = 1;
    g.simOx = wide.matches ? 0.3 : 0.5;
    g.simOy = wide.matches ? 0.6 : 0.4;
  };
  const size = () => {
    place();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(over.clientWidth * dpr), h = Math.round(over.clientHeight * dpr);
    if (over.width === w && over.height === h) return;
    for (const c of [under, over]) {
      c.width = w;
      c.height = h;
    }
    paint();
  };

  // The scene leans a little towards the pointer.
  const hero = stage.closest<HTMLElement>(".hero")!;
  const lean = (x: number, y: number) => {
    stage.style.setProperty("--lean-x", x.toFixed(3));
    stage.style.setProperty("--lean-y", y.toFixed(3));
  };
  hero.addEventListener("pointermove", (e) => {
    if (still.matches || e.pointerType !== "mouse") return;
    const r = hero.getBoundingClientRect();
    lean((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  });
  hero.addEventListener("pointerleave", () => lean(0, 0));

  toggle?.addEventListener("click", () => {
    paused = !paused;
    label();
    go();
  });
  document.addEventListener("visibilitychange", go);
  still.addEventListener("change", () => { paused = still.matches; label(); paint(); go(); });
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; go(); }).observe(stage);
  new ResizeObserver(size).observe(over);
  label();
  size();
  go();
}
