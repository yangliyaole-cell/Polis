import { MAP_SIZE } from "../game/constants";
import { readTile } from "../game/grid";
import type { GameState, TileType } from "../game/types";

const STEPS = 10;

function isDirt(type: TileType): boolean {
  return type === "cleared";
}

function waveOpen(type: TileType): boolean {
  return type === "empty";
}

function neighborOpen(
  tiles: GameState["tiles"],
  x: number,
  y: number,
  dx: number,
  dy: number,
): boolean {
  const nx = x + dx;
  const ny = y + dy;
  if (nx < 0 || ny < 0 || nx >= MAP_SIZE || ny >= MAP_SIZE) return false;
  const t = readTile(tiles, nx, ny).type;
  if (isDirt(t)) return false;
  return waveOpen(t);
}

function wave(along: number, across: number): number {
  return (
    Math.sin(along * 2.17 * Math.PI + across * 1.31) * 0.55 +
    Math.sin(along * 4.43 * Math.PI + across * 0.79) * 0.32 +
    Math.sin(along * 7.91 * Math.PI + across * 2.03) * 0.13
  );
}

function displace(
  px: number,
  py: number,
  open: boolean,
  ox: number,
  oy: number,
  along: number,
  across: number,
  amp: number,
): { x: number; y: number } {
  if (!open) return { x: px, y: py };
  const w = wave(along, across) * amp;
  return { x: px + ox * w, y: py + oy * w };
}

type Arm = {
  open: boolean;
  ox: number;
  oy: number;
  along: number;
  across: number;
};

function addCorner(
  path: Path2D,
  start: boolean,
  px: number,
  py: number,
  a: Arm,
  b: Arm,
  amp: number,
): void {
  let x = px;
  let y = py;
  if (a.open) {
    const w = wave(a.along, a.across) * amp;
    x += a.ox * w;
    y += a.oy * w;
  }
  if (b.open) {
    const w = wave(b.along, b.across) * amp;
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
  across: number,
  amp: number,
): void {
  for (let i = 1; i < STEPS; i++) {
    const t = i / STEPS;
    const p = displace(
      x0 + (x1 - x0) * t,
      y0 + (y1 - y0) * t,
      open,
      ox,
      oy,
      along0 + (along1 - along0) * t,
      across,
      amp,
    );
    path.lineTo(p.x, p.y);
  }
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
  amp: number,
): Path2D {
  const n = neighborOpen(tiles, x, y, 0, -1);
  const e = neighborOpen(tiles, x, y, 1, 0);
  const s = neighborOpen(tiles, x, y, 0, 1);
  const w = neighborOpen(tiles, x, y, -1, 0);
  const path = new Path2D();
  addCorner(
    path,
    true,
    0,
    0,
    { open: w, ox: -1, oy: 0, along: y, across: x },
    { open: n, ox: 0, oy: -1, along: x, across: y },
    amp,
  );
  pushEdge(path, 0, 0, size, 0, 0, -1, n, x, x + 1, y, amp);
  addCorner(
    path,
    false,
    size,
    0,
    { open: n, ox: 0, oy: -1, along: x + 1, across: y },
    { open: e, ox: 1, oy: 0, along: y, across: x + 1 },
    amp,
  );
  pushEdge(path, size, 0, size, size, 1, 0, e, y, y + 1, x + 1, amp);
  addCorner(
    path,
    false,
    size,
    size,
    { open: e, ox: 1, oy: 0, along: y + 1, across: x + 1 },
    { open: s, ox: 0, oy: 1, along: x + 1, across: y + 1 },
    amp,
  );
  pushEdge(path, size, size, 0, size, 0, 1, s, x + 1, x, y + 1, amp);
  addCorner(
    path,
    false,
    0,
    size,
    { open: s, ox: 0, oy: 1, along: x, across: y + 1 },
    { open: w, ox: -1, oy: 0, along: y + 1, across: x },
    amp,
  );
  pushEdge(path, 0, size, 0, 0, -1, 0, w, y + 1, y, x, amp);
  path.closePath();
  return path;
}

let scratch: HTMLCanvasElement | null = null;

function getScratch(dim: number): CanvasRenderingContext2D {
  if (!scratch) scratch = document.createElement("canvas");
  const d = Math.max(8, Math.ceil(dim));
  if (scratch.width !== d || scratch.height !== d) {
    scratch.width = d;
    scratch.height = d;
  }
  const ctx = scratch.getContext("2d");
  if (!ctx) {
    scratch = document.createElement("canvas");
    scratch.width = d;
    scratch.height = d;
    return scratch.getContext("2d")!;
  }
  return ctx;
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
  const amp = size * 0.18;
  const feather = Math.max(1.2, size * 0.1);
  const pad = Math.ceil(amp + feather * 2 + 2);
  const dim = size + pad * 2;
  const sctx = getScratch(dim);
  const sw = sctx.canvas.width;

  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = "source-over";
  sctx.filter = "none";
  sctx.clearRect(0, 0, sw, sw);

  const path = blobPath(tiles, x, y, size, amp);
  sctx.save();
  sctx.translate(pad, pad);
  sctx.filter = `blur(${feather}px)`;
  sctx.fillStyle = "#ffffff";
  sctx.fill(path);
  sctx.restore();

  sctx.filter = "none";
  sctx.globalCompositeOperation = "source-in";
  sctx.imageSmoothingEnabled = true;
  sctx.drawImage(dirt, pad - amp, pad - amp, size + amp * 2, size + amp * 2);
  sctx.globalCompositeOperation = "source-over";

  ctx.drawImage(sctx.canvas, 0, 0, dim, dim, sx - pad, sy - pad, dim, dim);
}
