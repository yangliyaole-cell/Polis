import { MAP_SIZE, TILE_SIZE } from "../game/constants";

export type Camera = {
  x: number;
  y: number;
  zoom: number;
};

export function createCamera(): Camera {
  const center = (MAP_SIZE * TILE_SIZE) / 2;
  return { x: center, y: center, zoom: 1.15 };
}

export function clampZoom(zoom: number): number {
  return Math.min(3.4, Math.max(0.22, zoom));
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
  cam.zoom = clampZoom(cam.zoom * factor);
  const after = screenToWorld(cam, sx, sy, width, height);
  cam.x += before.x - after.x;
  cam.y += before.y - after.y;
}
