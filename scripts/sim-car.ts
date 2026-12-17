// The sim hero's cars: the RoboRacer CAD model (public/models/car/roboracer-car.bin, see scripts/build-car-model.mjs), drawn live
// with WebGL on the hero's top canvas through the same camera as the track, so each car sits on the ground in true perspective,
// turns exactly with the track, rolls its wheels at the speed it drives and steers its front wheels through the bends.

export type V3 = [number, number, number];
export type CarDraw = {
  variant: number;
  /** The ground point under the car's middle, in the hero's world units. */
  p: V3;
  /** Heading about the vertical axis (radians, 0 = straight away from the camera). */
  heading: number;
  /** Front wheels' steering angle and the wheels' roll angle (radians). */
  steer: number;
  spin: number;
  /** Nose-up angle (the slope plus braking and accelerating) and roll (leaning out of a bend), radians. */
  tilt: number;
  roll: number;
  alpha: number;
};
export type View = { W: number; H: number; cam: V3; pitch: number; focal: number; scale: number };
export type CarRenderer = {
  render: (cars: CarDraw[], view: View) => void;
  /** Model mm to world units for a car `length` long, and the wheelbase and tyre radius in mm. */
  mm: (length: number) => number;
  wheelbase: number;
  tyreRadius: number;
};

const TYRE_R = 48, WHEELBASE = 325, LENGTH_MM = 504;
const WING = [184, 29, 42]; // the wing's red in the model, recoloured per car

const VS = `#version 300 es
in vec3 aPos; in vec3 aCol;
uniform vec3 uAt, uCam, uWheel;
uniform float uYaw, uK, uPitch, uFocal, uSpin, uSteer, uIsWheel, uFront, uTilt, uRoll;
uniform vec2 uHalf;
out vec3 vW; out vec3 vC;
void main(){
  vec3 m = aPos;
  if (uIsWheel > .5) {                                   // roll about the axle (x), steer about the vertical for the front pair
    vec3 l = m - uWheel;
    float cs = cos(uSpin), sn = sin(uSpin);
    l = vec3(l.x, l.y*cs - l.z*sn, l.y*sn + l.z*cs);
    if (uFront > .5) { float c2 = cos(uSteer), s2 = sin(uSteer); l = vec3(l.x*c2 + l.z*s2, l.y, -l.x*s2 + l.z*c2); }
    m = uWheel + l;
  }
  float ct = cos(uTilt), st = sin(uTilt);                // the body follows the slope, dips under braking, leans out of bends
  m = vec3(m.x, m.y*ct + m.z*st, -m.y*st + m.z*ct);
  float cr = cos(uRoll), sr = sin(uRoll);
  m = vec3(m.x*cr - m.y*sr, m.x*sr + m.y*cr, m.z);
  float c = cos(uYaw), s = sin(uYaw);
  vec3 w = uAt + uK * vec3(m.x*c + m.z*s, m.y, -m.x*s + m.z*c);
  vW = w; vC = aCol;
  vec3 q = w - uCam;                                     // the hero's own pinhole camera
  float cp = cos(uPitch), sp = sin(uPitch);
  float y = q.y*cp + q.z*sp, d = -q.y*sp + q.z*cp;
  float zc = (1001./999.)*d - 2.*1000./999.;
  gl_Position = vec4(uFocal*q.x/uHalf.x, uFocal*y/uHalf.y, zc, d);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vC;
uniform vec3 uCam, uLight;
uniform float uAlpha;
out vec4 o;
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));         // flat shading: the face's own normal, turned to face the camera
  if (dot(n, uCam - vW) < 0.) n = -n;
  float lit = 0.46 + 0.54*max(0., dot(n, uLight));
  o = vec4(vC*lit*uAlpha, uAlpha);
}`;
const SVS = `#version 300 es
in vec2 aUV;
uniform vec3 uAt, uCam; uniform float uYaw, uK, uPitch, uFocal, uTilt; uniform vec2 uHalf;
out vec2 vUV;
void main(){
  vUV = aUV;
  float c = cos(uYaw), s = sin(uYaw);
  vec2 m = aUV * vec2(185., 310.);                         // mm on the floor under the car: across, along
  float ct = cos(uTilt), st = sin(uTilt);                  // lying on the slope the car stands on
  vec3 f = vec3(m.x, m.y*st + 1.5, m.y*ct);
  vec3 w = uAt + uK * vec3(f.x*c + f.z*s, f.y, -f.x*s + f.z*c);
  vec3 q = w - uCam;
  float cp = cos(uPitch), sp = sin(uPitch);
  float y = q.y*cp + q.z*sp, d = -q.y*sp + q.z*cp;
  gl_Position = vec4(uFocal*q.x/uHalf.x, uFocal*y/uHalf.y, (1001./999.)*d - 2.*1000./999., d);
}`;
const SFS = `#version 300 es
precision highp float;
in vec2 vUV; uniform float uAlpha; out vec4 o;
void main(){ float r = length(vUV*vec2(1.05, 1.)); float a = (.38*smoothstep(1., .2, r) + .55*smoothstep(.8, .45, r))*uAlpha; o = vec4(0., 0., 0., a); }`;

export async function createCarRenderer(canvas: HTMLCanvasElement, url: string, accents: [number, number, number][]): Promise<CarRenderer | null> {
  const buf = await (await fetch(url)).arrayBuffer();
  const dv = new DataView(buf);
  const nV = dv.getUint32(4, true), nI = dv.getUint32(8, true), head = 104;
  const pos = Float32Array.from(new Int16Array(buf, head, nV * 3), (v) => v * dv.getFloat32(12, true));
  const col = new Uint8Array(buf, head + nV * 6, nV * 3);
  const idx = new Uint16Array(buf, head + nV * 6 + ((nV * 3 + 1) & ~1), nI);
  const range = (i: number): [number, number] => [dv.getUint32(16 + 8 * i, true), dv.getUint32(20 + 8 * i, true)];
  const centre = (w: number): V3 => [0, 1, 2].map((a) => dv.getFloat32(56 + 12 * w + 4 * a, true)) as V3;

  const g = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!g) return null;
  const program = (vs: string, fs: string) => {
    const p = g.createProgram()!;
    for (const [type, src] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]] as const) {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? "shader");
      g.attachShader(p, s);
    }
    g.linkProgram(p);
    return p;
  };
  const car = program(VS, FS), shadow = program(SVS, SFS);
  const U = (p: WebGLProgram, n: string) => g.getUniformLocation(p, n);

  // The car: one VAO per colour variant (the wing is recoloured), sharing the positions and indices.
  const posBuf = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, posBuf);
  g.bufferData(g.ARRAY_BUFFER, pos, g.STATIC_DRAW);
  const idxBuf = g.createBuffer();
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, idxBuf);
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW);
  const vaos = accents.map((accent) => {
    const vao = g.createVertexArray();
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, posBuf);
    const aPos = g.getAttribLocation(car, "aPos");
    g.enableVertexAttribArray(aPos);
    g.vertexAttribPointer(aPos, 3, g.FLOAT, false, 0, 0);
    const tinted = new Float32Array(nV * 3);
    for (let i = 0; i < nV; i++) {
      const wing = Math.abs(col[3 * i] - WING[0]) + Math.abs(col[3 * i + 1] - WING[1]) + Math.abs(col[3 * i + 2] - WING[2]) < 6;
      for (let k = 0; k < 3; k++) tinted[3 * i + k] = (wing ? accent[k] : col[3 * i + k]) / 255;
    }
    const cb = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, cb);
    g.bufferData(g.ARRAY_BUFFER, tinted, g.STATIC_DRAW);
    const aCol = g.getAttribLocation(car, "aCol");
    g.enableVertexAttribArray(aCol);
    g.vertexAttribPointer(aCol, 3, g.FLOAT, false, 0, 0);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, idxBuf);
    return vao;
  });
  // The shadow: a quad under the car.
  const svao = g.createVertexArray();
  g.bindVertexArray(svao);
  const sb = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, sb);
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  const sUV = g.getAttribLocation(shadow, "aUV");
  g.enableVertexAttribArray(sUV);
  g.vertexAttribPointer(sUV, 2, g.FLOAT, false, 0, 0);

  const light = [-0.35, 1, -0.25], lm = Math.hypot(...light);
  const wheels = [0, 1, 2, 3].map((w) => ({ c: centre(w), r: range(1 + w), front: w >= 2 }));
  const body = range(0);

  return {
    wheelbase: WHEELBASE,
    tyreRadius: TYRE_R,
    mm: (length) => length / LENGTH_MM,
    render(cars, view) {
      g.viewport(0, 0, canvas.width, canvas.height);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      const shared = (p: WebGLProgram, c: CarDraw) => {
        g.uniform3f(U(p, "uAt"), ...c.p);
        g.uniform3f(U(p, "uCam"), ...view.cam);
        g.uniform1f(U(p, "uYaw"), c.heading);
        g.uniform1f(U(p, "uK"), view.scale);
        g.uniform1f(U(p, "uPitch"), view.pitch);
        g.uniform1f(U(p, "uFocal"), view.focal);
        g.uniform2f(U(p, "uHalf"), view.W / 2, view.H / 2);
        g.uniform1f(U(p, "uAlpha"), c.alpha);
        g.uniform1f(U(p, "uTilt"), c.tilt);
        g.uniform1f(U(p, "uRoll"), p === car ? c.roll : 0);
      };
      for (const c of cars) {
        g.useProgram(shadow);
        g.disable(g.DEPTH_TEST);
        shared(shadow, c);
        g.bindVertexArray(svao);
        g.drawArrays(g.TRIANGLE_STRIP, 0, 4);

        g.useProgram(car);
        g.enable(g.DEPTH_TEST);
        shared(car, c);
        g.uniform3f(U(car, "uLight"), light[0] / lm, light[1] / lm, light[2] / lm);
        g.bindVertexArray(vaos[c.variant % vaos.length]);
        g.uniform1f(U(car, "uIsWheel"), 0);
        g.drawElements(g.TRIANGLES, body[1], g.UNSIGNED_SHORT, body[0] * 2);
        g.uniform1f(U(car, "uIsWheel"), 1);
        for (const w of wheels) {
          g.uniform3f(U(car, "uWheel"), ...w.c);
          g.uniform1f(U(car, "uSpin"), c.spin);
          g.uniform1f(U(car, "uSteer"), c.steer);
          g.uniform1f(U(car, "uFront"), w.front ? 1 : 0);
          g.drawElements(g.TRIANGLES, w.r[1], g.UNSIGNED_SHORT, w.r[0] * 2);
        }
      }
    },
  };
}
