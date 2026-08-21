import { readTile } from "../game/grid";
import type { GameState, Tile } from "../game/types";

import cornerNe from "../assets/walls/v1/wall-v1-corner-ne.png";
import cornerNw from "../assets/walls/v1/wall-v1-corner-nw.png";
import cornerSe from "../assets/walls/v1/wall-v1-corner-se.png";
import cornerSw from "../assets/walls/v1/wall-v1-corner-sw.png";
import cross from "../assets/walls/v1/wall-v1-cross.png";
import endE from "../assets/walls/v1/wall-v1-end-e.png";
import endN from "../assets/walls/v1/wall-v1-end-n.png";
import endS from "../assets/walls/v1/wall-v1-end-s.png";
import endW from "../assets/walls/v1/wall-v1-end-w.png";
import straightHMid from "../assets/walls/v1/wall-v1-straight-h-mid.png";
import straightVMid from "../assets/walls/v1/wall-v1-straight-v-mid.png";
import tE from "../assets/walls/v1/wall-v1-t-e.png";
import tN from "../assets/walls/v1/wall-v1-t-n.png";
import tS from "../assets/walls/v1/wall-v1-t-s.png";
import tW from "../assets/walls/v1/wall-v1-t-w.png";

export type WallSpriteKey =
  | "straight-v-mid"
  | "straight-h-mid"
  | "corner-ne"
  | "corner-nw"
  | "corner-se"
  | "corner-sw"
  | "cross"
  | "t-n"
  | "t-e"
  | "t-s"
  | "t-w"
  | "end-n"
  | "end-e"
  | "end-s"
  | "end-w";

const N = 1;
const E = 2;
const S = 4;
const W = 8;

const SRC: Record<WallSpriteKey, string> = {
  "straight-v-mid": straightVMid,
  "straight-h-mid": straightHMid,
  "corner-ne": cornerNe,
  "corner-nw": cornerNw,
  "corner-se": cornerSe,
  "corner-sw": cornerSw,
  cross,
  "t-n": tN,
  "t-e": tE,
  "t-s": tS,
  "t-w": tW,
  "end-n": endN,
  "end-e": endE,
  "end-s": endS,
  "end-w": endW,
};

const cache = new Map<WallSpriteKey, HTMLImageElement>();
let ready = false;
let loading: Promise<void> | null = null;

function loadOne(key: WallSpriteKey, src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      cache.set(key, img);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

export function loadWallSprites(): Promise<void> {
  if (ready) return Promise.resolve();
  if (loading) return loading;
  loading = Promise.all(
    (Object.entries(SRC) as [WallSpriteKey, string][]).map(([key, src]) =>
      loadOne(key, src),
    ),
  ).then(() => {
    ready = cache.size > 0;
  });
  return loading;
}

export function wallSpritesReady(): boolean {
  return ready;
}

function isWall(tile: Tile): boolean {
  return tile.type === "wall";
}

export function wallNeighborMask(
  tiles: GameState["tiles"],
  x: number,
  y: number,
  mapSize: number,
): number {
  let mask = 0;
  if (y > 0 && isWall(readTile(tiles, x, y - 1))) mask |= N;
  if (x < mapSize - 1 && isWall(readTile(tiles, x + 1, y))) mask |= E;
  if (y < mapSize - 1 && isWall(readTile(tiles, x, y + 1))) mask |= S;
  if (x > 0 && isWall(readTile(tiles, x - 1, y))) mask |= W;
  return mask;
}

export function pickWallSpriteKey(mask: number): WallSpriteKey {
  const n = (mask & N) !== 0;
  const e = (mask & E) !== 0;
  const s = (mask & S) !== 0;
  const w = (mask & W) !== 0;
  const count = (n ? 1 : 0) + (e ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0);

  if (count === 4) return "cross";
  if (count === 3) {
    if (!s) return "t-s";
    if (!n) return "t-n";
    if (!w) return "t-e";
    return "t-w";
  }
  if (count === 2) {
    if (n && s) return "straight-v-mid";
    if (e && w) return "straight-h-mid";
    if (n && e) return "corner-ne";
    if (n && w) return "corner-nw";
    if (s && e) return "corner-se";
    return "corner-sw";
  }
  if (count === 1) {
    if (n) return "end-s";
    if (s) return "end-n";
    if (e) return "end-w";
    return "end-e";
  }
  return "straight-v-mid";
}

export function getWallSprite(key: WallSpriteKey): HTMLImageElement | undefined {
  return cache.get(key);
}

export function drawWallSprite(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  x: number,
  y: number,
  sx: number,
  sy: number,
  size: number,
): void {
  if (!ready) return;
  const mask = wallNeighborMask(state.tiles, x, y, state.mapSize);
  const key = pickWallSpriteKey(mask);
  const img = cache.get(key);
  if (!img || img.width <= 0) return;

  const scale = size / img.width;
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = sx + (size - dw) / 2;
  const dy = sy + size - dh;
  ctx.drawImage(img, dx, dy, dw, dh);
}
