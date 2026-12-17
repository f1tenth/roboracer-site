// Turns the RoboRacer car CAD export (an OBJ in millimetres, one material, ~100k vertices, 14 MB) into a small binary the site
// loads: public/models/car/roboracer-car.bin. The OBJ is far over the repo's size limit and is not committed:
//   node scripts/build-car-model.mjs path/to/roboracer_car_assembled_mm.obj
// The CAD carries no colours, so each separate part (a connected piece of the mesh) is coloured by what it is and where it
// sits, and detail is thinned by vertex clustering. Output axes: x across the car, y up (0 = under the tyres), z forward, in mm.
//
// File layout (little endian): "RRC1", u32 vertices, u32 indices, f32 quantum (mm per int16 step),
//   5 x (u32 first index, u32 index count): the body, then the four wheels (tyre + hub: left-rear, right-rear, left-front, right-front),
//   4 x (f32 x, y, z): each wheel's centre, then int16 x3 positions, u8 x3 colours, u16 indices (the colours are padded to an even length).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const src = process.argv[2];
if (!src) throw new Error("usage: node scripts/build-car-model.mjs car.obj");
const P = [], F = [];
for (const line of readFileSync(src, "utf8").split("\n")) {
  const c = line.charCodeAt(0);
  if (c === 118 && line.charCodeAt(1) === 32) { const a = line.split(" "); P.push(+a[1], +a[2], +a[3]); }
  else if (c === 102 && line.charCodeAt(1) === 32) { const a = line.split(" "); F.push(parseInt(a[1]) - 1, parseInt(a[2]) - 1, parseInt(a[3]) - 1); }
}
const nV = P.length / 3, nF = F.length / 3;
// CAD: x forward, y down (the rear wing hangs towards -y), z across. Site: x across, y up from the tyres' underside, z forward.
const TYRE_R = 48, MID = 0.5;
const X = new Float64Array(nV), Y = new Float64Array(nV), Z = new Float64Array(nV);
for (let i = 0; i < nV; i++) { X[i] = P[3 * i + 2]; Y[i] = -P[3 * i + 1] + TYRE_R; Z[i] = P[3 * i] - MID; }

// Parts: faces that share an edge.
const parent = Int32Array.from({ length: nF }, (_, i) => i);
const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
const edge = new Map();
for (let f = 0; f < nF; f++) for (let k = 0; k < 3; k++) {
  const a = F[3 * f + k], b = F[3 * f + (k + 1) % 3], key = a < b ? a * nV + b : b * nV + a;
  const g = edge.get(key);
  if (g === undefined) edge.set(key, f); else { const ra = find(f), rb = find(g); if (ra !== rb) parent[ra] = rb; }
}
const groups = new Map();
for (let f = 0; f < nF; f++) { const r = find(f); (groups.get(r) ?? groups.set(r, []).get(r)).push(f); }
const parts = [...groups.values()].map((faces) => {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const f of faces) for (let k = 0; k < 3; k++) {
    const v = F[3 * f + k];
    b[0] = Math.min(b[0], X[v]); b[1] = Math.min(b[1], Y[v]); b[2] = Math.min(b[2], Z[v]);
    b[3] = Math.max(b[3], X[v]); b[4] = Math.max(b[4], Y[v]); b[5] = Math.max(b[5], Z[v]);
  }
  return { faces, b, n: faces.length };
}).sort((p, q) => q.n - p.n);

const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const COL = {
  tyre: hex(0x1b1c23), hub: hex(0xc4c7d3), wing: hex(0xb81d2a), slat: hex(0x5d6070), mark: hex(0xf2f3f7), deck: hex(0xeceef3),
  tub: hex(0x262833), arm: hex(0x3a3c49), pcb: hex(0x2c8a58), spring: hex(0xc81f2b), black: hex(0x16171d), dark: hex(0x30323f),
  mid: hex(0x646778), light: hex(0x9a9db0), bumper: hex(0x2b2d38),
};
// Cell size (mm) of the vertex clustering per kind of part: the tyres carry most of the triangles.
const CELL = { tyre: 1.7, hub: 1.1, def: 0.8 };

function classify(p) {
  const [x0, y0, z0, x1, y1, z1] = p.b, w = x1 - x0, h = y1 - y0, l = z1 - z0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  const wheel = (cx > 0 ? 1 : 0) + (cz > 0 ? 2 : 0);
  if (p.n > 8000) return { col: COL.tyre, wheel, cell: CELL.tyre };                                  // tyres
  if (p.n > 8000 - 1000 && h < 70 && h > 55) return { col: COL.hub, wheel, cell: CELL.hub };           // hubs inside them
  // rear wing: two side plates (red) with the slats between them and the lettering on the plates
  if (z1 < -8 && y0 > 85) {
    if (Math.abs(cx) > 55 && w < 4 && h > 150) return { col: COL.wing, cell: 0.6 };
    if (Math.abs(cx) > 55) return { col: COL.mark, cell: 0.5 };
    return { col: COL.slat, cell: 0.7 };
  }
  if (p.n > 2500 && y1 < 80 && w > 120) return { col: COL.tub, cell: CELL.def };
  if (h < 8 && w > 140 && l > 250) return { col: COL.deck, cell: CELL.def };                          // the deck plate
  if (Math.abs(cx) > 70 && p.n > 2000 && y0 < 40 && h > 28) return { col: COL.spring, cell: CELL.def };  // the dampers by the wheels
  if (p.n > 2000 && y1 < 60) return { col: COL.arm, cell: CELL.def };
  if (z0 > 195 || z1 < -215) return { col: COL.bumper, cell: CELL.def };                               // front and rear bumpers
  if (h < 7 && w * l > 2500 && y0 > 95) return { col: COL.pcb, cell: CELL.def };                      // flat boards on the deck
  if (y0 > 85 && z0 > 125) return { col: COL.black, cell: CELL.def };                                 // the front camera bar and its mounts
  if (y0 > 85) return { col: COL.dark, cell: CELL.def };                                              // electronics on the deck
  return { col: y1 < 70 ? COL.mid : COL.light, cell: CELL.def };
}

// Cluster each part's vertices on a grid (parts never share a cluster) and rebuild its triangles.
const outPos = [], outCol = [], bodyIdx = [], wheelIdx = [[], [], [], []];
const wheelBox = [null, null, null, null];
for (const p of parts) {
  const k = classify(p), cell = k.cell, remap = new Map(), idxOut = k.wheel === undefined ? bodyIdx : wheelIdx[k.wheel];
  const take = (v) => {
    const key = Math.floor(X[v] / cell) + "," + Math.floor(Y[v] / cell) + "," + Math.floor(Z[v] / cell);
    let r = remap.get(key);
    if (r === undefined) { r = { id: outPos.length / 3, n: 0, s: [0, 0, 0] }; remap.set(key, r); outPos.push(0, 0, 0); outCol.push(...k.col); }
    r.n++; r.s[0] += X[v]; r.s[1] += Y[v]; r.s[2] += Z[v];
    return r;
  };
  const tri = [];
  for (const f of p.faces) {
    const a = take(F[3 * f]), b = take(F[3 * f + 1]), c = take(F[3 * f + 2]);
    if (a !== b && b !== c && a !== c) tri.push(a.id, b.id, c.id);
  }
  for (const r of remap.values()) { outPos[3 * r.id] = r.s[0] / r.n; outPos[3 * r.id + 1] = r.s[1] / r.n; outPos[3 * r.id + 2] = r.s[2] / r.n; }
  idxOut.push(...tri);
  if (k.wheel !== undefined && p.n > 8000) wheelBox[k.wheel] = p.b;
}
// Drop vertices nothing uses, then write.
const idx = [...bodyIdx, ...wheelIdx.flat()];
const used = new Int32Array(outPos.length / 3).fill(-1);
let nu = 0;
for (const i of idx) if (used[i] < 0) used[i] = nu++;
const pos = new Float32Array(nu * 3), col = new Uint8Array(nu * 3);
for (let i = 0; i < used.length; i++) if (used[i] >= 0) { const j = used[i]; pos.set(outPos.slice(3 * i, 3 * i + 3), 3 * j); col.set(outCol.slice(3 * i, 3 * i + 3), 3 * j); }
if (nu > 65535) throw new Error("too many vertices for 16-bit indices: " + nu);
const Q = 0.02;
const q16 = new Int16Array(nu * 3);
for (let i = 0; i < pos.length; i++) q16[i] = Math.round(pos[i] / Q);
const ranges = []; let at = 0;
for (const list of [bodyIdx, ...wheelIdx]) { ranges.push([at, list.length]); at += list.length; }
const head = 4 + 4 + 4 + 4 + 5 * 8 + 4 * 12, pad = (nu * 3) & 1, bytes = new ArrayBuffer(head + q16.byteLength + col.byteLength + pad + idx.length * 2);
const dv = new DataView(bytes);
[...("RRC1")].forEach((ch, i) => dv.setUint8(i, ch.charCodeAt(0)));
dv.setUint32(4, nu, true); dv.setUint32(8, idx.length, true); dv.setFloat32(12, Q, true);
ranges.forEach(([s, n], i) => { dv.setUint32(16 + 8 * i, s, true); dv.setUint32(20 + 8 * i, n, true); });
wheelBox.forEach((b, i) => [0, 1, 2].forEach((a) => dv.setFloat32(56 + 12 * i + 4 * a, (b[a] + b[a + 3]) / 2, true)));
let o = head;
new Int16Array(bytes, o, q16.length).set(q16); o += q16.byteLength;
new Uint8Array(bytes, o, col.length).set(col); o += col.byteLength + pad;
if (o % 2) throw new Error("misaligned");
new Uint16Array(bytes, o, idx.length).set(Uint16Array.from(idx.map((i) => used[i])));
mkdirSync("public/models/car", { recursive: true });
writeFileSync("public/models/car/roboracer-car.bin", Buffer.from(bytes));
console.log(`${parts.length} parts; ${nV} -> ${nu} vertices, ${nF} -> ${idx.length / 3} triangles; ${(bytes.byteLength / 1024).toFixed(0)} KB`);
console.log("wheel centres", wheelBox.map((b) => [0, 1, 2].map((a) => Math.round((b[a] + b[a + 3]) / 2))));
