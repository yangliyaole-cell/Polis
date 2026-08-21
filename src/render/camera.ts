import {
  MAP_SIZE,
  TILE_SIZE,
  ZOOM_TILES_DEFAULT,
  ZOOM_TILES_IN,
  ZOOM_TILES_OUT,
} from "../game/constants";

export type Camera = {
  x: number;
  y: number;
  zoom: number;
};

export function zoomForTileSpan(cssSpan: number, tiles: number): number {
  return cssSpan / (TILE_SIZE * tiles);
}

export function clampZoom(zoom: number, cssW: number, cssH: number): number {
  const span = Math.min(cssW, cssH);
  const minZ = zoomForTileSpan(span, ZOOM_TILES_OUT);
  const maxZ = zoomForTileSpan(span, ZOOM_TILES_IN);
  return Math.min(maxZ, Math.max(minZ, zoom));
}

export function defaultZoom(cssW: number, cssH: number): number {
  const span = Math.min(cssW, cssH);
  return zoomForTileSpan(span, ZOOM_TILES_DEFAULT);
}

export function createCamera(cssW = 960, cssH = 640): Camera {
  const center = (MAP_SIZE * TILE_SIZE) / 2;
  return { x: center, y: center, zoom: defaultZoom(cssW, cssH) };
}

export function screenToWorld(
  cam: Camera,
  sx: number,
  sy: number,
  width: number,
  height: number,
): { x: number; y: number } {
  return {
    x: (sx - width / 2) / cam.zoom + cam.x,
    y: (sy - height / 2) / cam.zoom + cam.y,
  };
}

export function worldToScreen(
  cam: Camera,
  wx: number,
  wy: number,
  width: number,
  height: number,
): { x: number; y: number } {
  return {
    x: (wx - cam.x) * cam.zoom + width / 2,
    y: (wy - cam.y) * cam.zoom + height / 2,
  };
}

export function worldToTile(wx: number, wy: number): { x: number; y: number } {
  return {
    x: Math.floor(wx / TILE_SIZE),
    y: Math.floor(wy / TILE_SIZE),
  };
}

export function zoomAt(
  cam: Camera,
  sx: number,
  sy: number,
  width: number,
  height: number,
  factor: number,
): void {
  const before = screenToWorld(cam, sx, sy, width, height);
  cam.zoom = clampZoom(cam.zoom * factor, width, height);
  const after = screenToWorld(cam, sx, sy, width, height);
  cam.x += before.x - after.x;
  cam.y += before.y - after.y;
}
