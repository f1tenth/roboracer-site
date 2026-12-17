// The sim hero's cars: the RoboRacer CAD model (public/models/car/roboracer-car.bin, see scripts/build-car-model.mjs), rendered once
// into a sprite per heading with a small offscreen WebGL renderer, then drawn onto the hero's 2D canvas every frame.

export type CarSprites = {
  /** Draw car `variant` heading `heading` (radians, 0 = away from the camera) centred on (cx, cy), `width` px across. */
  draw: (ctx: CanvasRenderingContext2D, variant: number, heading: number, cx: number, cy: number, width: number, alpha: number) => void;
  /** The sprite covers this many mm across the model, and its centre is this high above the ground (mm). */
  span: number;
  centreY: number;
};

const HEADINGS = 64;
const SIZE = 224;
const SPAN = 600;     // mm shown across a sprite: the car with its wing, from any heading
const CENTRE_Y = 90;  // mm above the tyres' underside, the sprite's middle
const WING = [184, 29, 42]; // the wing's red in the model, recoloured per car

const VS = `#version 300 es
in vec3 aPos; in vec3 aCol;
uniform float uYaw, uPitch, uHalf;
out vec3 vW; out vec3 vC;
void main(){
  float c = cos(uYaw), s = sin(uYaw);
  vec3 w = vec3(aPos.x*c + aPos.z*s, aPos.y, -aPos.x*s + aPos.z*c);   // turned to its heading
  vW = w; vC = aCol;
  vec3 q = w - vec3(0., ${CENTRE_Y}., 0.);
  float cp = cos(uPitch), sp = sin(uPitch);                            // then seen from above at the hero's pitch
  gl_Position = vec4(q.x/uHalf, (q.y*cp + q.z*sp)/uHalf, (-q.y*sp + q.z*cp)/(uHalf*2.), 1.);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vC;
uniform vec3 uLight;
out vec4 o;
void main(){
  vec3 n = -normalize(cross(dFdx(vW), dFdy(vW)));                      // flat shading: the face's own normal
  float lit = 0.46 + 0.54*max(0., dot(n, uLight));
  o = vec4(vC*lit, 1.);
}`;

export async function loadCarSprites(url: string, pitch: number, accents: [number, number, number][]): Promise<CarSprites | null> {
  const buf = await (await fetch(url)).arrayBuffer();
  const dv = new DataView(buf);
  const nV = dv.getUint32(4, true), nI = dv.getUint32(8, true), head = 104;
  const pos = Float32Array.from(new Int16Array(buf, head, nV * 3), (v) => v * dv.getFloat32(12, true));
  const col = new Uint8Array(buf, head + nV * 6, nV * 3);
  const idx = new Uint16Array(buf, head + nV * 6 + ((nV * 3 + 1) & ~1), nI);

  const gl = document.createElement("canvas");
  gl.width = gl.height = SIZE;
  const g = gl.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!g) return null;
  const shader = (type: number, src: string) => {
    const s = g.createShader(type)!;
    g.shaderSource(s, src);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  const prog = g.createProgram()!;
  g.attachShader(prog, shader(g.VERTEX_SHADER, VS));
  g.attachShader(prog, shader(g.FRAGMENT_SHADER, FS));
  g.linkProgram(prog);
  g.useProgram(prog);
  const vao = g.createVertexArray();
  g.bindVertexArray(vao);
  const posBuf = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, posBuf);
  g.bufferData(g.ARRAY_BUFFER, pos, g.STATIC_DRAW);
  const aPos = g.getAttribLocation(prog, "aPos");
  g.enableVertexAttribArray(aPos);
  g.vertexAttribPointer(aPos, 3, g.FLOAT, false, 0, 0);
  const colBuf = g.createBuffer();
  const aCol = g.getAttribLocation(prog, "aCol");
  g.enableVertexAttribArray(aCol);
  const idxBuf = g.createBuffer();
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, idxBuf);
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW);
  g.uniform1f(g.getUniformLocation(prog, "uPitch"), pitch);
  g.uniform1f(g.getUniformLocation(prog, "uHalf"), SPAN / 2);
  const light = [-0.35, 1, -0.25], m = Math.hypot(...light);
  g.uniform3f(g.getUniformLocation(prog, "uLight"), light[0] / m, light[1] / m, light[2] / m);
  const uYaw = g.getUniformLocation(prog, "uYaw");
  g.enable(g.DEPTH_TEST);
  g.viewport(0, 0, SIZE, SIZE);
  g.clearColor(0, 0, 0, 0);

  const COLS = 8, ROWS = HEADINGS / COLS;
  const px = new Uint8Array(SIZE * SIZE * 4), cell = new ImageData(SIZE, SIZE);
  const atlases = accents.map((accent) => {
    const tinted = new Float32Array(nV * 3);
    for (let i = 0; i < nV; i++) {
      const wing = Math.abs(col[3 * i] - WING[0]) + Math.abs(col[3 * i + 1] - WING[1]) + Math.abs(col[3 * i + 2] - WING[2]) < 6;
      for (let k = 0; k < 3; k++) tinted[3 * i + k] = (wing ? accent[k] : col[3 * i + k]) / 255;
    }
    g.bindBuffer(g.ARRAY_BUFFER, colBuf);
    g.bufferData(g.ARRAY_BUFFER, tinted, g.STATIC_DRAW);
    g.vertexAttribPointer(aCol, 3, g.FLOAT, false, 0, 0);
    const atlas = document.createElement("canvas");
    atlas.width = COLS * SIZE;
    atlas.height = ROWS * SIZE;
    const a = atlas.getContext("2d")!;
    for (let h = 0; h < HEADINGS; h++) {
      g.uniform1f(uYaw, (h / HEADINGS) * Math.PI * 2);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      g.drawElements(g.TRIANGLES, nI, g.UNSIGNED_SHORT, 0);
      // Read the pixels back (rows come bottom-up and premultiplied) into this heading's cell of the atlas.
      g.readPixels(0, 0, SIZE, SIZE, g.RGBA, g.UNSIGNED_BYTE, px);
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const from = ((SIZE - 1 - y) * SIZE + x) * 4, to = (y * SIZE + x) * 4, al = px[from + 3];
          for (let k = 0; k < 3; k++) cell.data[to + k] = al ? Math.min(255, Math.round((px[from + k] * 255) / al)) : 0;
          cell.data[to + 3] = al;
        }
      }
      a.putImageData(cell, (h % COLS) * SIZE, Math.floor(h / COLS) * SIZE);
    }
    return atlas;
  });

  return {
    span: SPAN,
    centreY: CENTRE_Y,
    draw(ctx, variant, heading, cx, cy, width, alpha) {
      const h = ((Math.round((heading / (Math.PI * 2)) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS;
      ctx.globalAlpha = alpha;
      ctx.drawImage(atlases[variant % atlases.length], (h % COLS) * SIZE, Math.floor(h / COLS) * SIZE, SIZE, SIZE, cx - width / 2, cy - width / 2, width, width);
      ctx.globalAlpha = 1;
    },
  };
}
