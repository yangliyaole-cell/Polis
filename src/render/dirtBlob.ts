import { MAP_SIZE } from "../game/constants";
import { readTile } from "../game/grid";
import type { GameState, TileType } from "../game/types";

const STEPS = 8;

function isDirt(type: TileType): boolean {
  return type !== "empty";
}

function neighborDirt(
  tiles: GameState["tiles"],
  x: number,
  y: number,
  dx: number,
  dy: number,
): boolean {
  const nx = x + dx;
  const ny = y + dy;
  if (nx < 0 || ny < 0 || nx >= MAP_SIZE || ny >= MAP_SIZE) return true;
  return isDirt(readTile(tiles, nx, ny).type);
}

function neighborOpen(
  tiles: GameState["tiles"],
  x: number,
  y: number,
  dx: number,
  dy: number,
): boolean {
  return !neighborDirt(tiles, x, y, dx, dy);
}

function hash01(a: number, b: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

type EdgeStyle = {
  amp: number;
  freq: number;
  phase: number;
  freq2: number;
  phase2: number;
  feather: number;
};

function lineStyle(kind: number, line: number, size: number): EdgeStyle {
  const h = hash01(kind * 13.7 + line, 19.4);
  const h2 = hash01(kind * 21.3 + line, 44.8);
  return {
    amp: size * (0.04 + h * 0.045),
    freq: 1.2 + h * 1.6,
    phase: h * Math.PI * 2,
    freq2: 2.8 + h2 * 2.1,
    phase2: h2 * Math.PI * 2,
    feather: size * (0.03 + h2 * 0.035),
  };
}

function waveAt(along: number, style: EdgeStyle): number {
  return (
    Math.sin(along * style.freq * Math.PI + style.phase) * 0.7 +
    Math.sin(along * style.freq2 * Math.PI + style.phase2) * 0.3
  ) * style.amp;
}

type Arm = {
  open: boolean;
  ox: number;
  oy: number;
  along: number;
  style: EdgeStyle;
};

function addCorner(
  path: Path2D,
  start: boolean,
  px: number,
  py: number,
  a: Arm,
  b: Arm,
): void {
  let x = px;
  let y = py;
  if (a.open) {
    const w = waveAt(a.along, a.style);
    x += a.ox * w;
    y += a.oy * w;
  }
  if (b.open) {
    const w = waveAt(b.along, b.style);
    x += b.ox * w;
    y += b.oy * w;
  }
  if (start) path.moveTo(x, y);
  else path.lineTo(x, y);
}

function pushEdge(
  path: Path2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ox: number,
  oy: number,
  open: boolean,
  along0: number,
  along1: number,
  style: EdgeStyle,
): void {
  for (let i = 1; i < STEPS; i++) {
    const t = i / STEPS;
    let px = x0 + (x1 - x0) * t;
    let py = y0 + (y1 - y0) * t;
    if (open) {
      const w = waveAt(along0 + (along1 - along0) * t, style);
      px += ox * w;
      py += oy * w;
    }
    path.lineTo(px, py);
  }
}

function sampleEdge(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ox: number,
  oy: number,
  along0: number,
  along1: number,
  style: EdgeStyle,
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const w = waveAt(along0 + (along1 - along0) * t, style);
    pts.push({
      x: x0 + (x1 - x0) * t + ox * w,
      y: y0 + (y1 - y0) * t + oy * w,
    });
  }
  return pts;
}

export function dirtNeedsBlob(
  tiles: GameState["tiles"],
  x: number,
  y: number,
): boolean {
  return (
    neighborOpen(tiles, x, y, 0, -1) ||
    neighborOpen(tiles, x, y, 1, 0) ||
    neighborOpen(tiles, x, y, 0, 1) ||
    neighborOpen(tiles, x, y, -1, 0)
  );
}

function blobPath(
  tiles: GameState["tiles"],
  x: number,
  y: number,
  size: number,
): { path: Path2D; opens: { n: boolean; e: boolean; s: boolean; w: boolean }; styles: { n: EdgeStyle; e: EdgeStyle; s: EdgeStyle; w: EdgeStyle } } {
  const n = neighborOpen(tiles, x, y, 0, -1);
  const e = neighborOpen(tiles, x, y, 1, 0);
  const s = neighborOpen(tiles, x, y, 0, 1);
  const w = neighborOpen(tiles, x, y, -1, 0);
  const ns = lineStyle(0, y, size);
  const es = lineStyle(1, x + 1, size);
  const ss = lineStyle(0, y + 1, size);
  const ws = lineStyle(1, x, size);
  const path = new Path2D();
  addCorner(
    path,
    true,
    0,
    0,
    { open: w, ox: -1, oy: 0, along: y, style: ws },
    { open: n, ox: 0, oy: -1, along: x, style: ns },
  );
  pushEdge(path, 0, 0, size, 0, 0, -1, n, x, x + 1, ns);
  addCorner(
    path,
    false,
    size,
    0,
    { open: n, ox: 0, oy: -1, along: x + 1, style: ns },
    { open: e, ox: 1, oy: 0, along: y, style: es },
  );
  pushEdge(path, size, 0, size, size, 1, 0, e, y, y + 1, es);
  addCorner(
    path,
    false,
    size,
    size,
    { open: e, ox: 1, oy: 0, along: y + 1, style: es },
    { open: s, ox: 0, oy: 1, along: x + 1, style: ss },
  );
  pushEdge(path, size, size, 0, size, 0, 1, s, x + 1, x, ss);
  addCorner(
    path,
    false,
    0,
    size,
    { open: s, ox: 0, oy: 1, along: x, style: ss },
    { open: w, ox: -1, oy: 0, along: y + 1, style: ws },
  );
  pushEdge(path, 0, size, 0, 0, -1, 0, w, y + 1, y, ws);
  path.closePath();
  return { path, opens: { n, e, s, w }, styles: { n: ns, e: es, s: ss, w: ws } };
}

let scratch: HTMLCanvasElement | null = null;

function getScratch(dim: number): CanvasRenderingContext2D {
  if (!scratch) scratch = document.createElement("canvas");
  const d = Math.max(8, Math.ceil(dim));
  if (scratch.width !== d || scratch.height !== d) {
    scratch.width = d;
    scratch.height = d;
  }
  return scratch.getContext("2d")!;
}

function paintDirt(sctx: CanvasRenderingContext2D, dirt: HTMLCanvasElement, pad: number, amp: number, size: number): void {
  sctx.imageSmoothingEnabled = true;
  sctx.drawImage(dirt, pad - amp, pad - amp, size + amp * 2, size + amp * 2);
}

export function drawDirtBlob(
  ctx: CanvasRenderingContext2D,
  dirt: HTMLCanvasElement,
  tiles: GameState["tiles"],
  x: number,
  y: number,
  sx: number,
  sy: number,
  size: number,
): void {
  const { path, opens, styles } = blobPath(tiles, x, y, size);
  const amp = size * 0.1;
  const featherMax = Math.max(styles.n.feather, styles.e.feather, styles.s.feather, styles.w.feather);
  const pad = Math.ceil(amp + featherMax * 2 + 2);
  const dim = size + pad * 2;
  const sctx = getScratch(dim);
  const sw = sctx.canvas.width;

  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = "source-over";
  sctx.filter = "none";
  sctx.clearRect(0, 0, sw, sw);

  sctx.save();
  sctx.translate(pad, pad);
  sctx.fillStyle = "#fff";
  sctx.fill(path);
  sctx.restore();
  sctx.globalCompositeOperation = "source-in";
  paintDirt(sctx, dirt, pad, amp, size);
  sctx.globalCompositeOperation = "source-over";
  ctx.drawImage(sctx.canvas, 0, 0, dim, dim, sx - pad, sy - pad, dim, dim);

  const openEdges: { ox: number; oy: number; x0: number; y0: number; x1: number; y1: number; along0: number; along1: number; style: EdgeStyle }[] = [];
  if (opens.n) openEdges.push({ ox: 0, oy: -1, x0: 0, y0: 0, x1: size, y1: 0, along0: x, along1: x + 1, style: styles.n });
  if (opens.e) openEdges.push({ ox: 1, oy: 0, x0: size, y0: 0, x1: size, y1: size, along0: y, along1: y + 1, style: styles.e });
  if (opens.s) openEdges.push({ ox: 0, oy: 1, x0: size, y0: size, x1: 0, y1: size, along0: x + 1, along1: x, style: styles.s });
  if (opens.w) openEdges.push({ ox: -1, oy: 0, x0: 0, y0: size, x1: 0, y1: 0, along0: y + 1, along1: y, style: styles.w });

  for (const edge of openEdges) {
    sctx.globalCompositeOperation = "source-over";
    sctx.filter = "none";
    sctx.clearRect(0, 0, sw, sw);
    const pts = sampleEdge(
      edge.x0,
      edge.y0,
      edge.x1,
      edge.y1,
      edge.ox,
      edge.oy,
      edge.along0,
      edge.along1,
      edge.style,
    );
    sctx.save();
    sctx.translate(pad, pad);
    sctx.strokeStyle = "#ffffff";
    sctx.lineWidth = edge.style.feather * 2.1;
    sctx.lineCap = "round";
    sctx.lineJoin = "round";
    sctx.filter = `blur(${Math.max(0.7, edge.style.feather * 0.4)}px)`;
    sctx.beginPath();
    sctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) sctx.lineTo(pts[i].x, pts[i].y);
    sctx.stroke();
    sctx.restore();
    sctx.filter = "none";
    sctx.globalCompositeOperation = "source-in";
    paintDirt(sctx, dirt, pad, amp, size);
    sctx.globalCompositeOperation = "source-over";
    ctx.drawImage(sctx.canvas, 0, 0, dim, dim, sx - pad, sy - pad, dim, dim);
  }
}
