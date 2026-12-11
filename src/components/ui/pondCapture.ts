// The page itself, under the water. Where the browser can draw live HTML
// into a canvas (HTML-in-Canvas, in Chrome), the whole page is moved inside
// one while the pond is up. The canvas hands it to WebGL as a picture each
// time it changes, and one shader draws it bent by the waves, the koi
// underneath it, and the light on top. The page stays the page: it still
// lays itself out, scrolls, and takes clicks and typing as usual.
//
// The window keeps scrolling as it always does (a spacer keeps the page's
// height in its place), and the page inside the canvas is scrolled to match,
// so nothing on it needs to know it's been moved.

import {
  LIGHT,
  PAGE_REFRACT,
  PAGE_SHIFT,
  SURFACE,
  VERTEX,
  setLook,
  type Water,
  type WaterLook,
} from "./pondWater";

// What HTML-in-Canvas adds, which TypeScript doesn't know about yet
type DrawableCanvas = HTMLCanvasElement & {
  requestPaint: () => void;
  updateElementGeometry: (
    element: Element,
    geometry: { canvasTransform: DOMMatrix },
  ) => void;
  getElementImageDefaultSize?: (element: Element) => {
    width: number;
    height: number;
  };
};
type PaintEvent = Event & { changedElements?: readonly Element[] };
type CaptureGL = WebGL2RenderingContext & {
  texElementSubImage2D: (
    target: number,
    level: number,
    x: number,
    y: number,
    element: Element,
  ) => void;
};
// Moves a node without resetting it: focus, selection, playing media and
// iframes all carry on
type Movable = Node & { moveBefore?: (node: Node, child: Node | null) => void };

export const canCapture = () => {
  if (typeof document === "undefined") return false;
  const canvas = document.createElement("canvas") as Partial<DrawableCanvas>;
  const gl = globalThis.WebGL2RenderingContext?.prototype as
    | Partial<CaptureGL>
    | undefined;
  return (
    "onpaint" in canvas &&
    typeof canvas.requestPaint === "function" &&
    typeof canvas.updateElementGeometry === "function" &&
    typeof gl?.texElementSubImage2D === "function"
  );
};

// The page, the koi under it and the light over it, all bent by the water.
// Each colour is bent a little differently, blue the most, so the steep
// folds fringe with colour the way light through water does.
const POND = `${SURFACE}
uniform sampler2D uPage;
uniform sampler2D uKoi;
uniform vec3 uBg;
uniform float uKoiAlpha;
uniform float uFade;
${LIGHT}
const float REFRACT = ${PAGE_REFRACT.toFixed(1)};
const float SHIFT = ${PAGE_SHIFT.toFixed(1)};

// The slope across neighbouring cells: sharper than slope(), so the text
// warps in tight, steep folds
vec2 shift() {
  vec2 s = vec2(h(vec2(1.0, 0.0)) - h(vec2(-1.0, 0.0)),
                h(vec2(0.0, 1.0)) - h(vec2(0.0, -1.0))) * 0.5 * REFRACT;
  return clamp(s, -SHIFT, SHIFT) * uPx;
}

// What's seen at a point: the page, over the koi, over the water's floor
vec3 seen(vec2 uv) {
  vec4 page = texture(uPage, uv);
  vec4 koi = texture(uKoi, uv) * uKoiAlpha;
  vec3 under = koi.rgb + (1.0 - koi.a) * uBg;
  return page.rgb + (1.0 - page.a) * under;
}

void main() {
  vec2 s = shift();
  vec3 col = vec3(
    seen(vUv + s * 0.9).r,
    seen(vUv + s).g,
    seen(vUv + s * 1.14).b
  );
  vec4 light = waterLight();
  if (uMultiply > 0.5) col *= mix(vec3(1.0), light.rgb, uFade);
  else col = col * (1.0 - light.a * uFade) + light.rgb * uFade;
  color = vec4(col, 1.0);
}`;

export type Capture = {
  // Draw the next frame in this look, the koi this opaque, the water's light
  // this far faded in
  frame: (look: WaterLook, koiAlpha: number, fade: number) => void;
  resize: () => void;
  dispose: () => void;
};

// The colour behind the page, which the koi swim over
const background = () => {
  const parse = (color: string) => {
    const parts = color.match(/[\d.]+/g)?.map(Number) ?? [];
    return parts.length >= 3 && (parts[3] ?? 1) > 0
      ? ([parts[0] / 255, parts[1] / 255, parts[2] / 255] as const)
      : null;
  };
  return (
    parse(getComputedStyle(document.body).backgroundColor) ??
    parse(getComputedStyle(document.documentElement).backgroundColor) ?? [
      1, 1, 1,
    ]
  );
};

// Null if the page can't be taken in, in which case it's left as it was.
// `onFail` is called if it goes wrong later, once the page is back in place.
export const createCapture = (
  page: HTMLElement,
  koi: HTMLCanvasElement,
  water: Water,
  onFail: () => void,
): Capture | null => {
  const home = page.parentNode;
  if (!home) return null;

  const canvas = document.createElement("canvas") as DrawableCanvas;
  canvas.setAttribute("content", "drawable");
  canvas.setAttribute("data-pond-capture", "");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;display:block;margin:0;padding:0;border:0;z-index:10;";
  const stage = document.createElement("div");
  stage.setAttribute("drawable", "");
  stage.style.cssText =
    "position:relative;width:100%;height:100%;overflow:hidden;margin:0;padding:0;border:0;";
  canvas.appendChild(stage);

  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    premultipliedAlpha: true,
  }) as CaptureGL | null;
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, POND));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const where = (name: string) => gl.getUniformLocation(program, name);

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

  // The page on unit 0, the waves on 1, the koi on 2
  const texture = (unit: number) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };
  let pageTex = texture(0);
  const heightTex = texture(1);
  const koiTex = texture(2);
  gl.uniform1i(where("uPage"), 0);
  gl.uniform1i(where("uHeight"), 1);
  gl.uniform1i(where("uKoi"), 2);
  const uCell = where("uCell");
  const uPx = where("uPx");
  const uBg = where("uBg");
  const uKoiAlpha = where("uKoiAlpha");
  const uFade = where("uFade");

  // Move the page in, leaving a spacer of the same height in its place
  const spacer = document.createElement("div");
  spacer.setAttribute("aria-hidden", "true");
  spacer.style.cssText = `flex-shrink:0;height:${page.offsetHeight}px;`;
  const { scrollX, scrollY } = window;
  const focused = document.activeElement;
  const move = (to: Node, node: Node, before: Node | null) => {
    const target = to as Movable;
    if (target.moveBefore) {
      try {
        target.moveBefore(node, before);
        return;
      } catch {}
    }
    to.insertBefore(node, before);
  };
  const refocus = () => {
    if (
      focused instanceof HTMLElement &&
      focused !== document.body &&
      document.activeElement !== focused
    )
      focused.focus({ preventScroll: true });
  };
  home.insertBefore(spacer, page);
  document.body.appendChild(canvas);
  move(stage, page, null);
  refocus();
  window.scrollTo(scrollX, scrollY);
  stage.scrollTop = window.scrollY;

  // The spacer follows the page's height, so the window scrolls as far
  const sizer = new ResizeObserver(() => {
    spacer.style.height = `${page.offsetHeight}px`;
  });
  sizer.observe(page);

  // The window's scroll drives the page's. Anything that scrolls the page
  // itself (a link to a heading, say) scrolls the window instead.
  const onScroll = () => {
    if (stage.scrollTop !== Math.round(window.scrollY))
      stage.scrollTop = window.scrollY;
  };
  const onStageScroll = () => {
    if (Math.abs(stage.scrollTop - window.scrollY) > 1)
      window.scrollTo(window.scrollX, stage.scrollTop);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  stage.addEventListener("scroll", onStageScroll, { passive: true });

  let cssWidth = 0;
  let cssHeight = 0;
  let pageSize = [0, 0];
  let fresh = true;
  let heights = -1;
  let drawn = false;
  let bg = background();
  let bgAge = 0;
  let current: { look: WaterLook; koiAlpha: number; fade: number } | null =
    null;
  let dead = false;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssWidth = canvas.clientWidth || window.innerWidth;
    cssHeight = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uPx, 1 / cssWidth, 1 / cssHeight);
    // Where the page is drawn, for clicks and the like to find it: right
    // where it would be anyway
    canvas.updateElementGeometry(stage, { canvasTransform: new DOMMatrix() });
    fresh = true;
    heights = -1;
    canvas.requestPaint();
  };

  const uploadPage = () => {
    let size: { width: number; height: number };
    try {
      size = canvas.getElementImageDefaultSize?.(stage) ?? {
        width: canvas.width,
        height: canvas.height,
      };
    } catch {
      size = { width: canvas.width, height: canvas.height };
    }
    const w = Math.max(1, Math.ceil(size.width));
    const h = Math.max(1, Math.ceil(size.height));
    gl.activeTexture(gl.TEXTURE0);
    if (w !== pageSize[0] || h !== pageSize[1]) {
      // texStorage textures can't be resized, so it's made anew
      gl.deleteTexture(pageTex);
      pageTex = texture(0);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      pageSize = [w, h];
    }
    gl.bindTexture(gl.TEXTURE_2D, pageTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, stage);
  };

  const draw = () => {
    if (!current) return;
    const field = water.field();
    if (field.version !== heights) {
      heights = field.version;
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R16F,
        field.cols,
        field.rows,
        0,
        gl.RED,
        gl.FLOAT,
        field.heights,
      );
      gl.uniform2f(uCell, 1 / field.cols, 1 / field.rows);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, koi);

    // The theme can change under the pond: look again now and then
    if (++bgAge > 30) {
      bgAge = 0;
      bg = background();
    }
    gl.uniform3f(uBg, bg[0], bg[1], bg[2]);
    gl.uniform1f(uKoiAlpha, current.koiAlpha);
    gl.uniform1f(uFade, current.fade);
    setLook(gl, where, current.look);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawn = true;
  };

  // Drawn as the browser paints, once the page's picture is up to date
  const onPaint = (event: Event) => {
    try {
      const changed = (event as PaintEvent).changedElements;
      if (fresh || !changed || changed.length > 0) {
        uploadPage();
        fresh = false;
      }
      draw();
    } catch {
      fail();
    }
  };
  canvas.addEventListener("paint", onPaint);

  const dispose = () => {
    if (dead) return;
    dead = true;
    clearTimeout(watchdog);
    canvas.removeEventListener("paint", onPaint);
    canvas.removeEventListener("webglcontextlost", fail);
    window.removeEventListener("scroll", onScroll);
    stage.removeEventListener("scroll", onStageScroll);
    sizer.disconnect();
    const { scrollX: x, scrollY: y } = window;
    if (spacer.parentNode) move(spacer.parentNode, page, spacer);
    spacer.remove();
    refocus();
    canvas.remove();
    window.scrollTo(x, y);
    gl.deleteTexture(pageTex);
    gl.deleteTexture(heightTex);
    gl.deleteTexture(koiTex);
    gl.deleteBuffer(triangle);
    gl.deleteProgram(program);
  };

  // Better the page plain than gone: if it isn't drawn soon, or the canvas
  // gives out, it goes back where it was
  function fail() {
    if (dead) return;
    dispose();
    onFail();
  }
  canvas.addEventListener("webglcontextlost", fail);
  const watchdog = setTimeout(() => {
    if (!drawn) fail();
  }, 1500);

  resize();

  return {
    frame: (look, koiAlpha, fade) => {
      if (dead) return;
      current = { look, koiAlpha, fade };
      canvas.requestPaint();
    },
    resize,
    dispose,
  };
};
