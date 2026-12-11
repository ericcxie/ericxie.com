// The pond's surface: a sheet of water laid over the koi. Moving through it
// leaves a wake that spreads, bends the koi beneath it, and settles back to
// still. The waves are a height field stepped on the CPU at a coarse grid; the
// GPU does the bending and the light.
//
// It's drawn in two layers. The koi, bent by the water, go under the page.
// The light the water casts (its tint, the caustics and the sun's glints) is
// blended over the top of everything, so the page's cards and text lie under
// the water too, rather than floating on it.

// Size of a grid cell, in CSS px
export const CELL = 4;
// The waves are stepped at a fixed rate, whatever the frame rate
const STEP = 1 / 120;
// How hard a cell is pulled level with its neighbours. This sets how fast
// ripples spread, about 190px a second: slow, like a pond, not a bathtub.
const PULL = 0.6;
// Water is thick. Each step a cell keeps this much of its motion, so a wake
// fades within a second or so instead of rocking back and forth...
const FRICTION = 0.986;
// ...and its motion is blended this far towards its neighbours', which
// smooths the small, choppy ripples away first and leaves the soft ones
const VISCOSITY = 0.3;
// Waves fade out over this many cells at the edges of the screen instead of
// bouncing back off them
const SHORE = 24;
// Below this the water counts as still, and stops being stepped
const STILL = 0.0005;
// How far what's under the water looks shifted for a unit of slope, in px
const REFRACT = 26;
// The page is bent much harder than the koi, so the text visibly pulls and
// squeezes as a ripple passes over it, like print seen through a pond
export const PAGE_REFRACT = 800;
// Water flatter than this doesn't visibly bend the page
const MAP_FLAT = 0.001;
// How the water shows the page under it:
// - "capture": the page itself is drawn through the water elsewhere
//   (pondCapture), which only needs the waves, so no layers are drawn here
// - "filter": the page is bent by an SVG filter fed by pageMap, and only the
//   light is drawn here
// - "koi": the page can't be bent, so the koi are bent under it and the light
//   is laid over it
export type WaterMode = "capture" | "filter" | "koi";
// The most the page can be shifted by, either way, in px
export const PAGE_SHIFT = 64;

export type WaterLook = {
  // How the light layer is laid over the page. On a light page it multiplies:
  // the tint and the caustics shade the page, and focused light lifts it
  // back to white. On a dark page, which multiplying can't brighten, the
  // caustics are painted on, light where it gathers and dark where it
  // spreads.
  blend: "multiply" | "normal";
  // What the water does to the light passing through it, as a colour (for
  // multiply)
  tint: string;
  // Gathered and spread light (for normal)
  caustic: string;
  causticAlpha: number;
  shadeAlpha: number;
  // The sun caught on the crest of a ripple
  glint: string;
  glintAlpha: number;
  // Still water, seen from above: the sky's soft reflection across it, and
  // how much darker it gets towards the edges, where it reads as deeper
  sheen: number;
  vignette: number;
};

// The surface's heights, a grid of cols × rows cells CELL px across,
// starting a cell above and left of the screen's corner. `version` changes
// whenever they do.
export type Field = {
  heights: Float32Array;
  cols: number;
  rows: number;
  version: number;
};

export type PageMap = {
  image: Blob;
  left: number;
  top: number;
  width: number;
  height: number;
};

export type Water = {
  resize: (width: number, height: number) => void;
  // Push the surface down by `depth` in a soft dimple `reach` px across
  disturb: (x: number, y: number, depth: number, reach: number) => void;
  // Step the waves, draw `scene` (the koi) through them, and cast the light
  render: (scene: HTMLCanvasElement, dt: number, look: WaterLook) => void;
  // Whether there are any waves at all
  moving: () => boolean;
  // How far each part of the page looks shifted, as a displacement map for
  // an SVG filter (red across, green down, each ±PAGE_SHIFT around the
  // middle), one pixel per grid cell. It only covers the part of the screen
  // where the water is moving, `width` by `height` px from `left`, `top`, so
  // the filter only has that much of the page to bend; null when nothing
  // moves enough to show. It's an uncompressed BMP: building one is far
  // cheaper than encoding a PNG, and the browser decodes it off the main
  // thread.
  pageMap: () => PageMap | null;
  field: () => Field;
  dispose: () => void;
};

export const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  // Top-left origin, to match the canvas and the grid
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// The surface around a pixel, shared by both layers. Measured two cells
// apart, which smooths over the grid itself.
export const SURFACE = `#version 300 es
precision highp float;
uniform sampler2D uHeight;
uniform vec2 uCell;
uniform vec2 uPx;
in vec2 vUv;
out vec4 color;

float h(vec2 offset) {
  return texture(uHeight, vUv + offset * uCell).r;
}
float hc() { return h(vec2(0.0)); }
float hl() { return h(vec2(-2.0, 0.0)); }
float hr() { return h(vec2(2.0, 0.0)); }
float ht() { return h(vec2(0.0, -2.0)); }
float hb() { return h(vec2(0.0, 2.0)); }
vec2 slope() { return vec2(hr() - hl(), hb() - ht()) * 0.25; }
`;

// The koi, seen bent through the water
const UNDER = `${SURFACE}
uniform sampler2D uScene;
// How far the koi look shifted for a unit of slope, in px: none when the
// page, koi and all, is bent as a whole
uniform float uRefract;
void main() {
  color = texture(uScene, vUv + slope() * uRefract * uPx);
}`;

// The light the water casts on everything under it, given the surface's
// slope() and its height h() around a point, and vUv. `light` comes back as
// what to multiply by (uMultiply) or premultiplied light to lay over.
export const LIGHT = `
uniform float uMultiply;
uniform vec3 uTint;
uniform vec3 uCaustic;
uniform float uCausticAlpha;
uniform float uShadeAlpha;
uniform vec3 uGlint;
uniform float uGlintAlpha;
uniform float uSheen;
uniform float uVignette;

// How deep the floor lies, in grid cells: deeper focuses the light harder
const float DEPTH = 5.0;
// The sun, up and to the top left
const vec3 SUN = vec3(-0.32, -0.42, 0.85);

vec4 waterLight() {
  // Caustics: sunlight bent by the surface bunches up under a bump and
  // spreads out under a dip. How much a patch of light is squeezed is the
  // change in area as it falls to the floor, which comes from how the
  // surface curves.
  float c = hc();
  float hxx = (hr() - 2.0 * c + hl()) * 0.25;
  float hyy = (hb() - 2.0 * c + ht()) * 0.25;
  float hxy = (h(vec2(2.0, 2.0)) - h(vec2(-2.0, 2.0)) -
               h(vec2(2.0, -2.0)) + h(vec2(-2.0, -2.0))) * 0.0625;
  float area = (1.0 + DEPTH * hxx) * (1.0 + DEPTH * hyy) - DEPTH * DEPTH * hxy * hxy;
  float light = clamp(1.0 / max(abs(area), 0.4), 0.0, 2.5);

  // The sun's reflection, only on the slopes that tilt it to the eye
  vec3 n = normalize(vec3(-slope() * 6.0, 1.0));
  vec3 halfway = normalize(normalize(SUN) + vec3(0.0, 0.0, 1.0));
  float flat_ = pow(halfway.z, 220.0);
  float glint = max(pow(max(dot(n, halfway), 0.0), 220.0) - flat_, 0.0);

  // The still surface: the sky reflected in a broad, soft patch from the
  // top left, the water a little deeper towards the bottom right, and darker
  // at the edges. None of it moves.
  float sky = exp(-pow(length((vUv - vec2(0.18, 0.08)) * vec2(1.0, 1.3)) * 1.5, 2.0)) * uSheen;
  float deep = smoothstep(0.1, 1.1, dot(vUv, vec2(0.5, 0.5))) * uSheen;
  vec2 fromMiddle = (vUv * 2.0 - 1.0) * vec2(1.0, 0.85);
  float edge = smoothstep(0.5, 1.5, length(fromMiddle)) * uVignette;

  if (uMultiply > 0.5) {
    // Where the sky reflects, the water's tint washes out; where it's deep,
    // the tint gathers
    vec3 tint = mix(vec3(1.0), uTint, clamp(0.5 + deep * 1.2 - sky * 0.5, 0.0, 2.0));
    vec3 lit = tint * light * (1.0 - edge) + uGlint * glint * uGlintAlpha;
    return vec4(min(lit, 1.0), 1.0);
  }
  // Premultiplied: gathered light, glints and the sky's reflection, over
  // shade where light spreads and the water deepens
  float gathered = max(light - 1.0, 0.0) * uCausticAlpha + sky * 0.05;
  float spread = max(1.0 - light, 0.0) * uShadeAlpha + edge;
  float shine = glint * uGlintAlpha;
  vec3 rgb = uCaustic * gathered + uGlint * shine;
  float alpha = clamp(gathered + spread + shine, 0.0, 1.0);
  return vec4(min(rgb, alpha), alpha);
}`;

const OVER = `${SURFACE}${LIGHT}
void main() {
  color = waterLight();
}`;

export const rgb = (color: string) =>
  color.split(",").map((part) => Number(part) / 255) as [
    number,
    number,
    number,
  ];

type Layer = {
  gl: WebGL2RenderingContext;
  canvas: HTMLCanvasElement;
  where: (name: string) => WebGLUniformLocation | null;
  dispose: () => void;
};

// A canvas that draws one full-screen shader, with the height field on
// texture unit 1 and, if it's given one, a picture on unit 0
const layer = (canvas: HTMLCanvasElement, fragment: string): Layer | null => {
  const gl = canvas.getContext("webgl2", {
    premultipliedAlpha: true,
    antialias: false,
  });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // One triangle that covers the screen
  const triangle = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const textures = [0, 1].map((unit) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  });
  const where = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(where("uScene"), 0);
  gl.uniform1i(where("uHeight"), 1);

  // The context is kept: the canvas may be handed to createWater again
  const dispose = () => {
    textures.forEach((tex) => gl.deleteTexture(tex));
    gl.deleteBuffer(triangle);
    gl.deleteProgram(program);
  };

  return { gl, canvas, where, dispose };
};

// Null where WebGL2 isn't to be had; the pond then goes without a surface
export const createWater = (
  underCanvas: HTMLCanvasElement,
  overCanvas: HTMLCanvasElement,
  mode: WaterMode,
): Water | null => {
  // When the page is bent as a whole, the koi are bent with it, so they're
  // shown as they are and the under layer isn't needed
  const under = mode === "koi" ? layer(underCanvas, UNDER) : null;
  const over =
    mode === "filter" || (mode === "koi" && under)
      ? layer(overCanvas, OVER)
      : null;
  if (mode !== "capture" && !over) {
    under?.dispose();
    return null;
  }
  const layers = [under, over].filter((l): l is Layer => !!l);
  under?.gl.uniform1f(under.where("uRefract"), REFRACT);

  let cols = 0;
  let rows = 0;
  // The surface's height, how fast each cell is rising or falling, and room
  // to work out the next speeds
  let now = new Float32Array(0);
  let speed = new Float32Array(0);
  let nextSpeed = new Float32Array(0);
  // What's left of a wave after each step, cell by cell: less near the edges
  let shore = new Float32Array(0);
  let still = true;
  let behind = 0;
  // Whether the light layer already shows still water in this look
  let drawnStill: WaterLook | null = null;
  let version = 0;

  const upload = () => {
    version++;
    for (const { gl } of layers) {
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R16F,
        cols,
        rows,
        0,
        gl.RED,
        gl.FLOAT,
        now,
      );
    }
  };

  const resize = (w: number, h: number) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cols = Math.ceil(w / CELL) + 2;
    rows = Math.ceil(h / CELL) + 2;
    now = new Float32Array(cols * rows);
    speed = new Float32Array(cols * rows);
    nextSpeed = new Float32Array(cols * rows);
    shore = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const edge = Math.min(x, y, cols - 1 - x, rows - 1 - y) / SHORE;
        shore[y * cols + x] = edge >= 1 ? 1 : 0.86 + 0.14 * edge * edge;
      }
    }
    still = true;
    drawnStill = null;
    for (const { gl, canvas, where } of layers) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(where("uCell"), 1 / cols, 1 / rows);
      gl.uniform2f(where("uPx"), 1 / w, 1 / h);
    }
    upload();
  };

  // Calls `touch` with each cell inside a soft dimple, and how deep it is
  // there, 0 to 1
  const dimple = (
    x: number,
    y: number,
    reach: number,
    touch: (i: number, amount: number) => void,
  ) => {
    const cx = x / CELL;
    const cy = y / CELL;
    const r = Math.max(reach / CELL, 1);
    const x0 = Math.max(1, Math.floor(cx - r));
    const x1 = Math.min(cols - 2, Math.ceil(cx + r));
    const y0 = Math.max(1, Math.floor(cy - r));
    const y1 = Math.min(rows - 2, Math.ceil(cy + r));
    for (let gy = y0; gy <= y1; gy++) {
      for (let gx = x0; gx <= x1; gx++) {
        const d = ((gx - cx) ** 2 + (gy - cy) ** 2) / (r * r);
        if (d >= 1) continue;
        touch(gy * cols + gx, (1 - d) * (1 - d));
      }
    }
    still = false;
  };

  const disturb = (x: number, y: number, depth: number, reach: number) =>
    dimple(x, y, reach, (i, amount) => (now[i] -= depth * amount));

  // Each cell is pulled level with its neighbours and overshoots, so a
  // dimple spreads out as rings. The thickness of the water holds that
  // overshoot back: friction slows every cell, and viscosity evens out the
  // speeds of neighbouring cells.
  const step = () => {
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const i = y * cols + x;
        const around =
          (now[i - 1] + now[i + 1] + now[i - cols] + now[i + cols]) * 0.25;
        nextSpeed[i] = speed[i] + (around - now[i]) * PULL;
      }
    }
    let most = 0;
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const i = y * cols + x;
        const own = nextSpeed[i];
        const around =
          (nextSpeed[i - 1] +
            nextSpeed[i + 1] +
            nextSpeed[i - cols] +
            nextSpeed[i + cols]) *
          0.25;
        const v = (own + (around - own) * VISCOSITY) * FRICTION * shore[i];
        speed[i] = v;
        const h = (now[i] + v) * shore[i];
        now[i] = h;
        if (h > most) most = h;
        else if (-h > most) most = -h;
      }
    }
    return most;
  };

  const render = (scene: HTMLCanvasElement, dt: number, look: WaterLook) => {
    if (!still) {
      behind = Math.min(behind + dt, STEP * 8);
      let most = 0;
      while (behind >= STEP) {
        most = step();
        behind -= STEP;
      }
      if (most < STILL) {
        now.fill(0);
        speed.fill(0);
        still = true;
      }
      upload();
    }

    if (under) {
      const { gl } = under;
      gl.activeTexture(gl.TEXTURE0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        scene,
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Still water casts the same light every frame: draw it once
    if (!over || (still && drawnStill === look)) return;
    drawnStill = still ? look : null;
    setLook(over.gl, over.where, look);
    over.gl.drawArrays(over.gl.TRIANGLES, 0, 3);
  };

  // The slope across neighbouring cells: sharper than the shaders' two-cell
  // measure, so the text warps in tight, steep folds
  const pageMap = (): PageMap | null => {
    // The cells that are moving, and a little room round them for the
    // slopes at their edges
    let x0 = cols;
    let x1 = -1;
    let y0 = rows;
    let y1 = -1;
    for (let y = 0; y < rows; y++) {
      const row = y * cols;
      for (let x = 0; x < cols; x++) {
        const h = now[row + x];
        if (h > MAP_FLAT || h < -MAP_FLAT) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    x0 = Math.max(0, x0 - 3);
    y0 = Math.max(0, y0 - 3);
    x1 = Math.min(cols - 1, x1 + 3);
    y1 = Math.min(rows - 1, y1 + 3);
    const across = x1 - x0 + 1;
    const down = y1 - y0 + 1;

    const header = 54;
    const bytes = new Uint8Array(header + across * down * 4);
    const view = new DataView(bytes.buffer);
    view.setUint16(0, 0x4d42, true); // "BM"
    view.setUint32(2, bytes.length, true);
    view.setUint32(10, header, true);
    view.setUint32(14, 40, true);
    view.setInt32(18, across, true);
    view.setInt32(22, -down, true); // top row first
    view.setUint16(26, 1, true);
    view.setUint16(28, 32, true);
    view.setUint32(34, across * down * 4, true);

    const at = (x: number, y: number) =>
      now[
        Math.min(rows - 1, Math.max(0, y)) * cols +
          Math.min(cols - 1, Math.max(0, x))
      ];
    const toByte = (shift: number) =>
      Math.round(
        255 * Math.min(1, Math.max(0, 0.5 + shift / (2 * PAGE_SHIFT))),
      );
    let i = header;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        // Stored blue, green, red
        bytes[i] = 128;
        bytes[i + 1] = toByte(
          (at(x, y + 1) - at(x, y - 1)) * 0.5 * PAGE_REFRACT,
        );
        bytes[i + 2] = toByte(
          (at(x + 1, y) - at(x - 1, y)) * 0.5 * PAGE_REFRACT,
        );
        bytes[i + 3] = 255;
        i += 4;
      }
    }
    return {
      image: new Blob([bytes], { type: "image/bmp" }),
      left: x0 * CELL,
      top: y0 * CELL,
      width: across * CELL,
      height: down * CELL,
    };
  };

  const dispose = () => layers.forEach((l) => l.dispose());

  return {
    resize,
    disturb,
    render,
    moving: () => !still,
    pageMap,
    field: () => ({ heights: now, cols, rows, version }),
    dispose,
  };
};

// Sets LIGHT's uniforms for a look
export const setLook = (
  gl: WebGL2RenderingContext,
  where: (name: string) => WebGLUniformLocation | null,
  look: WaterLook,
) => {
  gl.uniform1f(where("uMultiply"), look.blend === "multiply" ? 1 : 0);
  gl.uniform3f(where("uTint"), ...rgb(look.tint));
  gl.uniform3f(where("uCaustic"), ...rgb(look.caustic));
  gl.uniform1f(where("uCausticAlpha"), look.causticAlpha);
  gl.uniform1f(where("uShadeAlpha"), look.shadeAlpha);
  gl.uniform3f(where("uGlint"), ...rgb(look.glint));
  gl.uniform1f(where("uGlintAlpha"), look.glintAlpha);
  gl.uniform1f(where("uSheen"), look.sheen);
  gl.uniform1f(where("uVignette"), look.vignette);
};
