// The sim page's hero scene: one still, flowing track that frames the words, with a few cars driving it.
// The cars are the RoboRacer CAD model, drawn live in 3D (scripts/sim-car.ts); the track's shape is this page's own.
import { createCarRenderer, type CarRenderer } from "./sim-car";

type V3 = [number, number, number];
/** Where a car is: p, the ground point under its middle; f, l, u: its forward, left and up directions in the world. */
type CarPose = { p: V3; f: V3; l: V3; u: V3 };

type Pt = [number, number];
type Box = { left: number; right: number; top: number; bottom: number };

// The wide shape, as control points on a 1447 x 610 sketch: x across the hero, y from 54 (top of the
// words) through 400 (under the buttons) to 575 (the track's lowest run). Cars drive it in this order: in
// from the right edge, down and along under the buttons, then up the left side into the distance. A B-spline
// runs near the points rather than through them, so the curve stays smooth everywhere.
const WIDE: Pt[] = [
  [1760, 250], [1520, 262], [1340, 296], [1262, 370], [1224, 462], [1080, 532], [860, 566], [620, 576],
  [390, 562], [206, 505], [112, 410], [128, 312], [228, 248], [318, 208], [350, 150], [352, 90],
];
// Narrow screens: its own strip under the buttons, as fractions of the strip.
const NARROW: Pt[] = [
  [1.35, 0.1], [1.05, 0.16], [0.9, 0.3], [0.94, 0.58], [0.74, 0.82], [0.44, 0.86], [0.14, 0.76],
  [0.06, 0.46], [0.2, 0.22], [0.42, 0.12], [0.46, 0],
];

const PITCH = (33 * Math.PI) / 180;
const FOCAL = 1250; // a fairly short lens: the near run is wide, the far ends taper
const SAMPLES = 640;
const CARS = [0.2, 0.47, 0.74]; // where each starts, as a share of the lap
/** The cars' wings: the real car's red, then the page's cyan and magenta. */
const ACCENTS: [number, number, number][] = [[184, 29, 42], [0, 209, 218], [251, 80, 220]];
/** The edges' glow, as [extra width in px, opacity]: soft wide strokes under each edge. */
const GLOW: [number, number][] = [[16, 0.025], [10, 0.045], [5, 0.075]];

const stage = document.querySelector<HTMLElement>(".hero .stage");
if (stage) {
  const hero = stage.closest<HTMLElement>(".hero")!;
  const [under, over] = Array.from(stage.querySelectorAll("canvas"));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wide = window.matchMedia("(min-width: 1101px)");

  let W = 0, H = 0, dpr = 1, unit = 2.4, size = 1.6;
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
    const reach = 200 - 60 * Math.max(0, Math.min(1, (W - 1440) / 480)); // on big screens the sweep sits tighter under the buttons
    const low = Math.min(H - 62, t.bottom + reach);
    return WIDE.map(([x, y]) => {
      let sx = (x * W) / 1447;
      const sy = y <= 400 ? t.top + ((y - 54) / 346) * (t.bottom - t.top) : t.bottom + ((y - 400) / 175) * (low - t.bottom);
      // Beside the words, never on them.
      if (y < 420) sx = x < 724 ? Math.min(sx, t.left - 74) : Math.max(sx, t.right + 70);
      return [sx, sy];
    });
  };

  const build = () => {
    unit = wide.matches ? 2.5 : 1.8;
    size = wide.matches ? 2.05 : 1.4;
    const roadPx = wide.matches ? 74 : 34; // the road's width at the middle of the hero
    D = (FOCAL * unit) / roadPx;
    cam = [0, D * Math.sin(PITCH), -D * Math.cos(PITCH)];
    const P = shape().map(([x, y]) => floorAt(x, y));
    // A cubic B-spline (ends repeated), then resampled evenly.
    const Q = [P[0], P[0], ...P, P[P.length - 1], P[P.length - 1]];
    const fine: V3[] = [];
    for (let i = 0; i < Q.length - 3; i++) {
      for (let k = 0; k < 40; k++) {
        const t = k / 40, t2 = t * t, t3 = t2 * t;
        const w = [(1 - t) ** 3 / 6, (3 * t3 - 6 * t2 + 4) / 6, (-3 * t3 + 3 * t2 + 3 * t + 1) / 6, t3 / 6];
        fine.push([0, 1, 2].map((a) => w.reduce((v, wj, j) => v + wj * Q[i + j][a], 0)) as V3);
      }
    }
    const run = [0];
    for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][2] - fine[i - 1][2]));
    const total = run[run.length - 1];
    // Rollers, long and smooth: three on the near run and two on the way up.
    const hill = (s: number) =>
      ([[0.34, 1.25, 0.026], [0.43, 1.25, 0.026], [0.52, 1.1, 0.026], [0.8, 0.45, 0.04]] as const).reduce(
        (h, [c, tall, span]) => h + tall * Math.exp(-(((s - c * total) / (total * span)) ** 2)), 0) * (wide.matches ? 1 : 0.6);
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

  /** The road fades into the distance at its far (left) end. */
  const shown = (i: number) => Math.max(0, Math.min(1, (SAMPLES - i) / 90));

  const paintTrack = () => {
    const g = under.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineCap = "round";
    g.lineJoin = "round";
    const quad = (q: V3[]) => {
      const s = q.map(project);
      if (s.some((v) => !v)) return false;
      g.beginPath();
      s.forEach((v, k) => (k ? g.lineTo(v!.sx, v!.sy) : g.moveTo(v!.sx, v!.sy)));
      g.closePath();
      return true;
    };
    const order = Array.from({ length: SAMPLES }, (_, i) => i).sort((a, b) => project(C[b])!.d - project(C[a])!.d);
    // Curtains of cyan light from the edges to below the floor, fading downwards: all first, so none
    // shows through the surface in front of it on a hill.
    [0.17, 0.11, 0.06, 0.025].forEach((alpha, j) => {
      const top = (p: V3): V3 => [p[0], p[1] - j * 0.28 * (1 + p[1]), p[2]];
      const bottom = (p: V3): V3 => [p[0], p[1] - (j + 1) * 0.28 * (1 + p[1]), p[2]];
      g.fillStyle = `rgba(0,209,218,${alpha})`;
      for (const i of order) {
        g.globalAlpha = shown(i);
        for (const E of [L, R]) if (quad([top(E[i]), top(E[i + 1]), bottom(E[i + 1]), bottom(E[i])])) g.fill();
      }
    });
    for (const i of order) {
      g.globalAlpha = shown(i);
      const slope = (C[i + 1][1] - C[i][1]) / (len[i + 1] - len[i]);
      const lit = Math.max(0, Math.min(1, 0.5 - slope * 1.3));
      g.fillStyle = g.strokeStyle = `rgb(${Math.round(32 + 62 * lit)},${Math.round(20 + 44 * lit)},${Math.round(70 + 120 * lit)})`;
      g.lineWidth = 1;
      if (quad([L[i], R[i], R[i + 1], L[i + 1]])) {
        g.fill();
        if (shown(i) === 1) g.stroke();
      }
      if (i % 12 === 0) {
        const p = project(L[i]), q = project(R[i]);
        if (p && q) {
          g.strokeStyle = "rgba(238,240,247,.1)";
          g.beginPath(); g.moveTo(p.sx, p.sy); g.lineTo(q.sx, q.sy); g.stroke();
        }
      }
    }
    g.globalAlpha = 1;
    const colour = g.createLinearGradient(0, 0, W, 0);
    colour.addColorStop(0, "#00d1da");
    colour.addColorStop(0.57, "#fb00ff");
    colour.addColorStop(1, "#8b5cf6");
    // The edges as whole lines up to the fade, then in short runs of falling strength.
    const line = (E: V3[], a: number, b: number) => {
      g.beginPath();
      for (let i = a; i <= b; i++) {
        const p = project(E[i])!;
        if (i === a) g.moveTo(p.sx, p.sy);
        else g.lineTo(p.sx, p.sy);
      }
      g.stroke();
    };
    const edges = (strength: number) => {
      for (const E of [L, R]) {
        g.globalAlpha = strength;
        line(E, 0, SAMPLES - 90);
        for (let a = SAMPLES - 90; a < SAMPLES; a += 6) {
          g.globalAlpha = strength * shown(a + 3);
          line(E, a, a + 6);
        }
      }
    };
    const thick = wide.matches ? 2.4 : 1.5;
    g.lineCap = "butt";
    g.strokeStyle = "#fb00ff";
    for (const [extra, alpha] of GLOW) {
      g.lineWidth = thick + extra * (wide.matches ? 1 : 0.55);
      edges(alpha);
    }
    g.lineCap = "round";
    g.strokeStyle = colour;
    g.lineWidth = thick;
    edges(1);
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
    const p = at(s), a = at(s - 1.2), b = at(s + 1.2);
    const norm = (v: V3): V3 => { const m = Math.hypot(...v) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
    const cross = (x: V3, y: V3): V3 => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const f = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const l = norm(cross(f, [0, 1, 0]));
    return { p, f, l, u: norm(cross(l, f)), i: Math.floor((s / total) * SAMPLES) };
  };

  let cars: CarRenderer | null = null;
  const start = () =>
    createCarRenderer(over, "/models/car/roboracer-car.bin", ACCENTS)
      .then((r) => { cars = r; paintCars(); go(); })
      .catch(() => { /* the track still shows without the cars */ });
  start();
  // If the browser drops the graphics context (a busy GPU, a sleeping tab), build the cars again when it is back.
  over.addEventListener("webglcontextlost", (e) => { e.preventDefault(); cars = null; });
  over.addEventListener("webglcontextrestored", () => { start(); });

  const heading = (pose: CarPose) => Math.atan2(pose.f[0], pose.f[2]);
  const BASE = 1.2; // the stretch either side of a point that its turning is read from
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

  // Each car is simulated, not animated: a bicycle model (rear axle, wheelbase, steering angle) drives it, a pure-pursuit
  // steering law tries to follow the road, a speed controller brakes it for bends and a spring-and-damper body leans and dips
  // with the forces on it. Heading, speed and pose all come out of that, so they are smooth and obey the same limits.
  const VMAX = 7.6, VMIN = 3.6, ACC = 3.2, BRAKE = 5.5, STEER_MAX = 0.5, STEER_RATE = 3;
  type Sim = {
    x: number; z: number; psi: number; v: number; delta: number; // rear axle, heading, speed, steering angle
    s: number; roll: number; rollV: number; dip: number; dipV: number; spin: number;
    aLat: number; aLong: number; ground: number; slope: number;
  };
  let sims: Sim[] = [];
  let simT = 0;
  let speedAt: number[] = [], speedFor = 0;

  /** The road's centre line at arc length s: position, plus the segment index and fraction. */
  const centre = (s: number) => {
    const total = len[SAMPLES], v = clamp(s, 0, total - 1e-3);
    let lo = 0, hi = SAMPLES;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= v) lo = m; else hi = m; }
    const f = (v - len[lo]) / (len[lo + 1] - len[lo]);
    return { x: C[lo][0] + (C[lo + 1][0] - C[lo][0]) * f, y: C[lo][1] + (C[lo + 1][1] - C[lo][1]) * f, z: C[lo][2] + (C[lo + 1][2] - C[lo][2]) * f, i: lo, f };
  };
  /** The speed grip allows round the bend at s, then braking and acceleration limits applied along the road. */
  const profile = () => {
    if (speedFor === len[SAMPLES] && speedAt.length) return speedAt;
    const turn = Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const a = heading(poseAt(len[i] - BASE)), b = heading(poseAt(len[i] + BASE));
      return Math.abs(wrap(b - a)) / (2 * BASE);
    });
    const sorted = [...turn].sort((x, y) => x - y), sharp = sorted[Math.floor(sorted.length * 0.9)] || 1e-3;
    const V = turn.map((k) => clamp(VMIN * Math.sqrt(sharp / Math.max(k, 1e-6)), VMIN, VMAX));
    for (let i = 0; i < SAMPLES; i++) V[i + 1] = Math.min(V[i + 1], Math.sqrt(V[i] ** 2 + 2 * ACC * (len[i + 1] - len[i])));
    for (let i = SAMPLES; i > 0; i--) V[i - 1] = Math.min(V[i - 1], Math.sqrt(V[i] ** 2 + 2 * BRAKE * (len[i] - len[i - 1])));
    speedFor = len[SAMPLES];
    return (speedAt = V);
  };

  const spawn = (s: number): Sim => {
    const p = centre(s), q = centre(s + 1), V = profile();
    return { x: p.x, z: p.z, psi: Math.atan2(q.x - p.x, q.z - p.z), v: V[p.i], delta: 0, s, roll: 0, rollV: 0, dip: 0, dipV: 0, spin: 0, aLat: 0, aLong: 0, ground: p.y, slope: 0 };
  };

  const step = (c: Sim, dt: number, L: number, k: number) => {
    const total = len[SAMPLES], V = profile();
    // Where on the road the rear axle is: the nearest point just ahead of where it was.
    let best = c.s, bd = Infinity;
    for (let s = c.s - 0.5; s <= c.s + 3; s += 0.1) {
      const p = centre(s), d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    c.s = best;
    // Steering: aim at a point on the road ahead (further ahead the faster it goes), turn the wheels to arrive there.
    const look = 1.4 + 0.3 * c.v, t = centre(c.s + look);
    const alpha = wrap(Math.atan2(t.x - c.x, t.z - c.z) - c.psi);
    const want = clamp(Math.atan2(2 * L * Math.sin(alpha), look), -STEER_MAX, STEER_MAX);
    c.delta += clamp(want - c.delta, -STEER_RATE * dt, STEER_RATE * dt);   // the steering can only turn so fast
    // Speed: follow the grip-limited profile with limited braking and acceleration.
    const idx = Math.min(SAMPLES - 1, Math.floor((c.s / total) * SAMPLES));
    const vt = V[idx];
    const a = clamp((vt - c.v) * 3, -BRAKE, ACC);
    c.aLong = a;
    c.v = Math.max(0.5, c.v + a * dt);
    // The bicycle model.
    const yawRate = (c.v * Math.tan(c.delta)) / L;
    c.psi += yawRate * dt;
    c.x += c.v * Math.sin(c.psi) * dt;
    c.z += c.v * Math.cos(c.psi) * dt;
    c.aLat = c.v * yawRate;
    c.spin += (c.v * dt) / (cars!.tyreRadius * k);
    // The body on its springs: leans out of a bend, dips under braking, lifts under power.
    const W0 = 14, ZETA = 0.45;
    const rollTarget = 0.045 * clamp(c.aLat / 6, -1, 1), dipTarget = 0.03 * clamp(a / BRAKE, -1, 1);
    c.rollV += (W0 * W0 * (rollTarget - c.roll) - 2 * ZETA * W0 * c.rollV) * dt;
    c.roll += c.rollV * dt;
    c.dipV += (W0 * W0 * (dipTarget - c.dip) - 2 * ZETA * W0 * c.dipV) * dt;
    c.dip += c.dipV * dt;
    // The ground under each axle: the car's height and slope come from where its two axles stand.
    const rear = centre(c.s), ahead = { x: c.x + L * Math.sin(c.psi), z: c.z + L * Math.cos(c.psi) };
    let fs = c.s, fd = Infinity;
    for (let s = c.s; s <= c.s + 2 * L + 1; s += 0.05) {
      const p = centre(s), d = (p.x - ahead.x) ** 2 + (p.z - ahead.z) ** 2;
      if (d < fd) { fd = d; fs = s; }
    }
    const front = centre(fs);
    c.ground = (rear.y + front.y) / 2;
    c.slope = Math.atan2(front.y - rear.y, L);
  };

  const simulate = (now: number, L: number, k: number) => {
    if (!sims.length) {
      sims = CARS.map((at) => spawn(at * len[SAMPLES]));
      simT = now;
    }
    const DT = 1 / 120;
    let n = 0;
    while (simT + DT <= now && n++ < 120) {
      simT += DT;
      for (const [i, c] of sims.entries()) {
        step(c, DT, L, k);
        if (c.s > len[SAMPLES] - 0.6) sims[i] = spawn(0.5);   // off the far end: back to the start of the road
      }
    }
  };

  const paintCars = () => {
    if (!cars) return;
    const r = cars;
    const k = r.mm(size * 1.3);                                            // world units per mm: a car is about 1.3 x `size` long
    const L = r.wheelbase * k;
    simulate(clock, L, k);
    const list = sims
      .map((c, n) => {
        const i = Math.min(SAMPLES - 1, Math.floor((c.s / len[SAMPLES]) * SAMPLES));
        const mid = { x: c.x + (L / 2) * Math.sin(c.psi), z: c.z + (L / 2) * Math.cos(c.psi) };
        return { n, c, mid, i };
      })
      .sort((x, y) => (project([y.mid.x, y.c.ground, y.mid.z])?.d ?? 0) - (project([x.mid.x, x.c.ground, x.mid.z])?.d ?? 0))
      .map(({ n, c, mid, i }) => ({
        variant: n, p: [mid.x, c.ground, mid.z] as V3, heading: c.psi, steer: c.delta, spin: c.spin % (Math.PI * 2),
        tilt: c.slope + c.dip, roll: c.roll, alpha: shown(i) ** 2,
      }))
      .filter((c) => c.alpha > 0.01);
    r.render(list, { W, H, cam, pitch: PITCH, focal: FOCAL, scale: k });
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
    sims = [];
    speedAt = [];
    paintTrack();
    paintCars();
  };

  document.addEventListener("visibilitychange", go);
  still.addEventListener("change", () => { paintCars(); go(); });
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; go(); }).observe(stage);
  new ResizeObserver(layout).observe(over);
  document.fonts.ready.then(() => { layout(); go(); });
}
