// The sim page's hero scene: one still, flowing track that frames the words, with a few cars driving it.
// The car models are the /3d page's (src/components/going3d/rcCar.ts); the track's shape is this page's own.
import { drawCar, type CarPose, type V3 } from "../src/components/going3d/rcCar";

type Pt = [number, number];
type Box = { left: number; right: number; top: number; bottom: number };

// The wide shape, drawn on a 1447 x 610 sketch: x across the hero, y from 54 (top of the words) through
// 400 (under the buttons) to 575 (the track's lowest point). It starts beside the paragraph, swings out
// to the left, runs under the buttons and climbs the right side.
const WIDE: Pt[] = [
  [432, 196], [352, 232], [254, 274], [198, 326], [190, 392], [228, 452], [318, 502], [448, 552], [600, 574],
  [752, 556], [890, 516], [1000, 468], [1108, 424], [1222, 382], [1282, 326], [1252, 272], [1180, 244],
  [1158, 208], [1222, 184], [1340, 196], [1500, 244],
];
// Narrow screens: its own strip under the buttons, as fractions of the strip.
const NARROW: Pt[] = [
  [0.3, 0.1], [0.12, 0.24], [0.08, 0.52], [0.22, 0.76], [0.48, 0.82], [0.68, 0.62], [0.86, 0.56],
  [0.9, 0.32], [0.78, 0.18], [0.88, 0.04], [1.12, 0.06],
];

const PITCH = (42 * Math.PI) / 180;
const FOCAL = 2200;
const SAMPLES = 520;
const CARS = [0.1, 0.43, 0.76]; // where each starts, as a share of the lap
const SPEED = 5.2; // world units a second

const stage = document.querySelector<HTMLElement>(".hero .stage");
if (stage) {
  const hero = stage.closest<HTMLElement>(".hero")!;
  const [under, over] = Array.from(stage.querySelectorAll("canvas"));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wide = window.matchMedia("(min-width: 1101px)");

  let W = 0, H = 0, dpr = 1, unit = 1.8, size = 1.35;
  let D = 60;
  let cam: V3 = [0, 0, 0];
  let L: V3[] = [], R: V3[] = [], C: V3[] = [], len: number[] = [];
  let clock = 0, last = 0, frame = 0, visible = true;

  const project = (q: V3) => {
    const dx = q[0] - cam[0], dy = q[1] - cam[1], dz = q[2] - cam[2];
    const y = dy * Math.cos(PITCH) + dz * Math.sin(PITCH);
    const d = -dy * Math.sin(PITCH) + dz * Math.cos(PITCH);
    return d > 1 ? { sx: (W / 2 + (FOCAL * dx) / d) , sy: H / 2 - (FOCAL * y) / d, d } : null;
  };
  /** The point on the floor that shows at (sx, sy). */
  const floorAt = (sx: number, sy: number): V3 => {
    const rx = (sx - W / 2) / FOCAL, ry = -(sy - H / 2) / FOCAL;
    const dy = ry * Math.cos(PITCH) - Math.sin(PITCH);
    const dz = ry * Math.sin(PITCH) + Math.cos(PITCH);
    const t = -cam[1] / dy;
    return [cam[0] + rx * t, 0, cam[2] + dz * t];
  };

  const textBox = (): Box => {
    const o = stage.getBoundingClientRect();
    const box = { left: W, right: 0, top: H, bottom: 0 };
    hero.querySelectorAll(".eyebrow, h1, .lead, .ctas a").forEach((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const r of [...Array.from(range.getClientRects()), el.getBoundingClientRect()]) {
        if (el.tagName !== "A" && r.width > W * 0.8) continue; // a block's own box, not its text
        box.left = Math.min(box.left, r.left - o.left);
        box.right = Math.max(box.right, r.right - o.left);
        box.top = Math.min(box.top, r.top - o.top);
        box.bottom = Math.max(box.bottom, r.bottom - o.top);
      }
    });
    return box;
  };

  /** The shape's points on screen for this size. */
  const shape = (): Pt[] => {
    if (!wide.matches) return NARROW.map(([x, y]) => [x * W, y * H]);
    const t = textBox();
    const low = H - 62;
    return WIDE.map(([x, y]) => {
      let sx = (x * W) / 1447;
      const sy = y <= 400 ? t.top + ((y - 54) / 346) * (t.bottom - t.top) : t.bottom + ((y - 400) / 175) * (low - t.bottom);
      // Beside the words, never on them.
      if (y < 420) sx = x < 724 ? Math.min(sx, t.left - 34) : Math.max(sx, t.right + 70);
      return [sx, sy];
    });
  };

  const build = () => {
    unit = wide.matches ? 1.8 : 1.5;
    size = wide.matches ? 1.85 : 1.3;
    const roadPx = wide.matches ? 62 : 30;
    D = (FOCAL * unit) / roadPx;
    cam = [0, D * Math.sin(PITCH), -D * Math.cos(PITCH)];
    const P = shape().map(([x, y]) => floorAt(x, y));
    // A smooth curve through the points, then resampled evenly.
    const fine: V3[] = [];
    for (let i = 0; i < P.length - 1; i++) {
      const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
      for (let k = 0; k < 40; k++) {
        const t = k / 40, t2 = t * t, t3 = t2 * t;
        const at = (j: 0 | 2) =>
          0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
        fine.push([at(0), 0, at(2)]);
      }
    }
    const run = [0];
    for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][2] - fine[i - 1][2]));
    const total = run[run.length - 1];
    // Two sets of rollers: the hills that make it read as 3D.
    const hill = (s: number) =>
      [0.34, 0.405, 0.47, 0.66, 0.725].reduce((h, c, i) => h + (i < 3 ? 0.85 : 0.6) * Math.exp(-(((s - c * total) / (total * 0.019)) ** 2)), 0) * (wide.matches ? 1 : 0.6);
    C = []; len = [];
    let j = 0;
    for (let i = 0; i <= SAMPLES; i++) {
      const s = (total * i) / SAMPLES;
      while (j < run.length - 2 && run[j + 1] < s) j++;
      const f = (s - run[j]) / (run[j + 1] - run[j] || 1);
      C.push([fine[j][0] + (fine[j + 1][0] - fine[j][0]) * f, hill(s), fine[j][2] + (fine[j + 1][2] - fine[j][2]) * f]);
      len.push(s);
    }
    L = []; R = [];
    C.forEach((c, i) => {
      const a = C[Math.max(0, i - 1)], b = C[Math.min(SAMPLES, i + 1)];
      const tx = b[0] - a[0], tz = b[2] - a[2], m = Math.hypot(tx, tz) || 1;
      const nx = (-tz / m) * (unit / 2), nz = (tx / m) * (unit / 2);
      L.push([c[0] + nx, c[1], c[2] + nz]);
      R.push([c[0] - nx, c[1], c[2] - nz]);
    });
  };

  /** The track fades in at its start and out at its end. */
  const shown = (i: number) => Math.max(0, Math.min(1, i / 36, (SAMPLES - i) / 16));

  const paintTrack = () => {
    const g = under.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const quad = (q: V3[]) => {
      const s = q.map(project);
      if (s.some((v) => !v)) return false;
      g.beginPath();
      s.forEach((v, k) => (k ? g.lineTo(v!.sx, v!.sy) : g.moveTo(v!.sx, v!.sy)));
      g.closePath();
      return true;
    };
    const order = Array.from({ length: SAMPLES }, (_, i) => i).sort((a, b) => project(C[b])!.d - project(C[a])!.d);
    const down = (p: V3, y: number): V3 => [p[0], y, p[2]];
    // All the sides first, so none shows through the surface in front of it on a hill: from each edge
    // down to under the floor, giving the slab and its hills their depth.
    for (const i of order) {
      g.globalAlpha = shown(i);
      for (const E of [L, R]) {
        if (quad([E[i], E[i + 1], down(E[i + 1], -0.55), down(E[i], -0.55)])) {
          g.fillStyle = "rgba(0,150,170,.17)";
          g.fill();
        }
      }
    }
    for (const i of order) {
      const a = shown(i);
      if (a <= 0) continue;
      g.globalAlpha = a;
      // the surface, lit on the slopes that face the light
      const slope = (C[i + 1][1] - C[i][1]) / (len[i + 1] - len[i]);
      const lit = Math.max(0, Math.min(1, 0.5 - slope * 1.4 + C[i][1] * 0.1));
      g.fillStyle = g.strokeStyle = `rgb(${Math.round(34 + 58 * lit)},${Math.round(24 + 36 * lit)},${Math.round(72 + 112 * lit)})`;
      g.lineWidth = a < 1 ? 0 : 1;
      if (quad([L[i], R[i], R[i + 1], L[i + 1]])) {
        g.fill();
        if (a === 1) g.stroke();
      }
      if (i % 9 === 0) {
        const p = project(L[i]), q = project(R[i]);
        if (p && q) {
          g.strokeStyle = "rgba(238,240,247,.12)";
          g.beginPath(); g.moveTo(p.sx, p.sy); g.lineTo(q.sx, q.sy); g.stroke();
        }
      }
      // the two edges: cyan to magenta to violet across the hero
      for (const E of [L, R]) {
        const p = project(E[i]), q = project(E[i + 1]);
        if (!p || !q) continue;
        const t = Math.max(0, Math.min(1, p.sx / W));
        const mix = (from: number[], to: number[], u: number) => from.map((v, k) => Math.round(v + (to[k] - v) * u)).join(",");
        g.strokeStyle = `rgb(${t < 0.57 ? mix([0, 209, 218], [251, 0, 255], t / 0.57) : mix([251, 0, 255], [139, 92, 246], (t - 0.57) / 0.43)})`;
        g.lineWidth = wide.matches ? 2.2 : 1.4;
        g.lineCap = "round";
        g.beginPath(); g.moveTo(p.sx, p.sy); g.lineTo(q.sx, q.sy); g.stroke();
      }
    }
    g.globalAlpha = 1;
  };

  /** A car's pose s units along the track. */
  const poseAt = (s: number): CarPose & { i: number } => {
    const total = len[SAMPLES];
    const at = (u: number): V3 => {
      const v = Math.max(0, Math.min(total - 1e-3, u));
      const i = Math.min(SAMPLES - 1, Math.floor((v / total) * SAMPLES));
      const f = (v - len[i]) / (len[i + 1] - len[i]);
      return [0, 1, 2].map((k) => C[i][k] + (C[i + 1][k] - C[i][k]) * f) as V3;
    };
    const p = at(s), a = at(s - 0.5), b = at(s + 0.5);
    const norm = (v: V3): V3 => { const m = Math.hypot(...v) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
    const cross = (x: V3, y: V3): V3 => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const f = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const l = norm(cross(f, [0, 1, 0]));
    return { p, f, l, u: norm(cross(l, f)), i: Math.floor((s / total) * SAMPLES) };
  };

  const paintCars = () => {
    const g = over.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineCap = "round";
    g.lineJoin = "round";
    const total = len[SAMPLES];
    CARS.map((at, n) => ({ n, pose: poseAt((at * total + clock * SPEED) % total) }))
      .sort((a, b) => project(b.pose.p)!.d - project(a.pose.p)!.d)
      .forEach(({ n, pose }) => {
        const fade = shown(pose.i);
        if (fade > 0.01) drawCar(g, pose, n, project, cam, 1, fade, { size });
      });
  };

  const running = () => visible && !still.matches && !document.hidden;
  const tick = (now: number) => {
    frame = 0;
    if (!running()) return;
    clock += Math.min(0.05, (now - last) / 1000);
    last = now;
    paintCars();
    frame = requestAnimationFrame(tick);
  };
  const go = () => {
    if (running() && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  const layout = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = over.clientWidth;
    H = over.clientHeight;
    for (const c of [under, over]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    build();
    paintTrack();
    paintCars();
  };

  document.addEventListener("visibilitychange", go);
  still.addEventListener("change", () => { paintCars(); go(); });
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; go(); }).observe(stage);
  new ResizeObserver(layout).observe(over);
  document.fonts.ready.then(() => { layout(); go(); });
}
