import { t } from "../i18n/locale";
import { MAP_SIZE, TILE_SIZE } from "../game/constants";
import { readTile } from "../game/grid";
import type { GameState, Tile, TileType } from "../game/types";
import { screenToWorld, worldToScreen, type Camera } from "./camera";
import { dirtNeedsBlob, drawDirtBlob } from "./dirtBlob";
import { getTileTextures, tileTexturesReady } from "./textures";
import { drawWallSprite, wallSpritesReady } from "./wallSprites";

const FILL: Record<TileType, string> = {
  empty: "#4a7a42",
  cleared: "#b89858",
  house: "#d4a03a",
  shop: "#3b8fd4",
  wall: "#8a909b",
  barracks: "#a45a28",
  hq: "#f0d36c",
};

const TINT: Partial<Record<TileType, string>> = {
  house: "rgba(212, 160, 58, 0.28)",
  shop: "rgba(59, 143, 212, 0.28)",
  wall: "rgba(80, 86, 96, 0.38)",
  barracks: "rgba(164, 90, 40, 0.32)",
  hq: "rgba(240, 211, 108, 0.22)",
};

function fallbackFill(tile: Tile, x: number, y: number): string {
  if (tile.type === "empty") {
    return (x + y) % 2 === 0 ? "#4a7a42" : "#456f40";
  }
  if (tile.type === "cleared") {
    return (x + y) % 2 === 0 ? "#b89858" : "#ad9050";
  }
  return FILL[tile.type];
}

function sheetFor(
  tile: Tile,
  tex: ReturnType<typeof getTileTextures>,
): HTMLCanvasElement {
  if (tile.type === "empty") return tex.grass;
  if (tile.type === "cleared") return tex.dirt;
  return tex.stone;
}

function drawTileTexture(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  sx: number,
  sy: number,
  w: number,
  h: number,
  tex: ReturnType<typeof getTileTextures>,
): void {
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sheetFor(tile, tex), sx, sy, w, h);
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cam: Camera,
  cssW: number,
  cssH: number,
  hover: { x: number; y: number } | null,
): void {
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = "#12141a";
  ctx.fillRect(0, 0, cssW, cssH);

  const topLeft = screenToWorld(cam, 0, 0, cssW, cssH);
  const bottomRight = screenToWorld(cam, cssW, cssH, cssW, cssH);
  const x0 = Math.max(0, Math.floor(topLeft.x / TILE_SIZE) - 1);
  const y0 = Math.max(0, Math.floor(topLeft.y / TILE_SIZE) - 1);
  const x1 = Math.min(MAP_SIZE - 1, Math.floor(bottomRight.x / TILE_SIZE) + 1);
  const y1 = Math.min(MAP_SIZE - 1, Math.floor(bottomRight.y / TILE_SIZE) + 1);

  const origin = worldToScreen(cam, 0, 0, cssW, cssH);
  const mapPx = MAP_SIZE * TILE_SIZE * cam.zoom;
  ctx.fillStyle = "#1e3b24";
  ctx.fillRect(origin.x, origin.y, mapPx, mapPx);

  const size = TILE_SIZE * cam.zoom;
  const ready = tileTexturesReady();
  const tex = getTileTextures();

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const tile = readTile(state.tiles, x, y);
      const sx = origin.x + x * size;
      const sy = origin.y + y * size;
      const w = size + 0.5;
      const h = size + 0.5;

      if (ready) {
        if (tile.type === "cleared") {
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(tex.grass, sx, sy, w, h);
        } else {
          drawTileTexture(ctx, tile, sx, sy, w, h, tex);
        }
        const tint = tile.type === "wall" && wallSpritesReady() ? undefined : TINT[tile.type];
        if (tint) {
          ctx.fillStyle = tint;
          ctx.fillRect(sx, sy, w, h);
        }
      } else {
        ctx.fillStyle = fallbackFill(tile, x, y);
        ctx.fillRect(sx, sy, w, h);
      }

      if (tile.owner === "enemy" && tile.type !== "empty" && tile.type !== "cleared") {
        ctx.fillStyle = "rgba(140, 28, 28, 0.48)";
        ctx.fillRect(sx, sy, w, h);
      }
    }
  }

  if (ready) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const tile = readTile(state.tiles, x, y);
        if (tile.type !== "cleared") continue;
        const sx = origin.x + x * size;
        const sy = origin.y + y * size;
        const w = size + 0.5;
        const h = size + 0.5;
        if (dirtNeedsBlob(state.tiles, x, y)) {
          drawDirtBlob(ctx, tex.dirt, state.tiles, x, y, sx, sy, size);
        } else {
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(tex.dirt, sx, sy, w, h);
        }
        if (tile.owner === "enemy") {
          ctx.fillStyle = "rgba(140, 28, 28, 0.48)";
          ctx.fillRect(sx, sy, w, h);
        }
      }
    }
  }

  if (wallSpritesReady()) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const tile = readTile(state.tiles, x, y);
        if (tile.type !== "wall") continue;
        const sx = origin.x + x * size;
        const sy = origin.y + y * size;
        drawWallSprite(ctx, state, x, y, sx, sy, size);
      }
    }
  }

  for (const job of state.clearingJobs) {
    if (job.x < x0 || job.x > x1 || job.y < y0 || job.y > y1) continue;
    const sx = origin.x + job.x * size;
    const sy = origin.y + job.y * size;
    const progress = Math.min(1, job.elapsed / job.totalDays);
    ctx.fillStyle = "rgba(212, 176, 90, 0.35)";
    ctx.fillRect(sx, sy, size * progress, size + 0.5);
    ctx.strokeStyle = "rgba(255, 226, 122, 0.75)";
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 1, sy + 1, size - 2, size - 2);
  }

  if (size >= 14) {
    ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
    ctx.lineWidth = 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const tile = readTile(state.tiles, x, y);
        if (tile.type === "empty" || tile.type === "cleared") continue;
        ctx.strokeRect(origin.x + x * size, origin.y + y * size, size, size);
      }
    }
  }

  if (size >= 20) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.max(10, size * 0.32)}px system-ui, sans-serif`;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const tile = readTile(state.tiles, x, y);
        if (tile.type === "empty" || tile.type === "cleared") continue;
        const sx = origin.x + x * size + size / 2;
        const sy = origin.y + y * size + size * 0.38;
        const skipGlyph = tile.type === "wall" && wallSpritesReady();
        if (!skipGlyph) {
          ctx.fillStyle = tile.owner === "enemy" ? "#fff4e8" : "#1a1408";
          ctx.fillText(glyph(tile.type), sx, sy);
        }
        if (tile.garrison >= 1 && size >= 18) {
          ctx.font = `600 ${Math.max(9, size * 0.26)}px ui-monospace, monospace`;
          ctx.fillStyle = "#0d1117";
          ctx.fillText(String(Math.floor(tile.garrison)), sx, sy + size * 0.32);
          ctx.font = `600 ${Math.max(10, size * 0.32)}px system-ui, sans-serif`;
        }
      }
    }
  }

  for (const army of state.armies) {
    let px = army.x;
    let py = army.y;
    if (army.path.length > 0 && army.moveProgress > 0) {
      px += (army.path[0].x - army.x) * army.moveProgress;
      py += (army.path[0].y - army.y) * army.moveProgress;
    }
    const cx = origin.x + (px + 0.5) * size;
    const cy = origin.y + (py + 0.5) * size;
    const r = Math.max(5, size * 0.28);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = army.owner === "player" ? "#5b8cff" : "#e23d3d";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0b0d12";
    ctx.stroke();
    if (size >= 16) {
      ctx.fillStyle = "#fff";
      ctx.font = `700 ${Math.max(9, size * 0.24)}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(Math.floor(army.troops)), cx, cy);
    }
  }

  const outline = (tileX: number, tileY: number, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.strokeRect(
      origin.x + tileX * size + 1,
      origin.y + tileY * size + 1,
      size - 2,
      size - 2,
    );
  };

  if (hover && hover.x >= 0 && hover.y >= 0 && hover.x < MAP_SIZE && hover.y < MAP_SIZE) {
    outline(hover.x, hover.y, "rgba(255,255,255,0.55)", 2);
  }
  if (state.selected) {
    outline(state.selected.x, state.selected.y, "#ffe27a", 2.5);
  }
}

function glyph(type: TileType): string {
  switch (type) {
    case "house":
      return t("glyph.house");
    case "shop":
      return t("glyph.shop");
    case "wall":
      return t("glyph.wall");
    case "barracks":
      return t("glyph.barracks");
    case "hq":
      return t("glyph.hq");
    default:
      return "";
  }
}
