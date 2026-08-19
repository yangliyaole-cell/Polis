import { DIRS } from "./constants";
import { inBounds, readTile } from "./grid";
import type { Tile, Vec2 } from "./types";

function moveCost(tiles: Record<string, Tile>, x: number, y: number): number {
  const tile = readTile(tiles, x, y);
  if (tile.type === "wall") return 7;
  if (tile.garrison > 0 && tile.owner === "player") return 3;
  return 1;
}

export function findPath(
  mapSize: number,
  tiles: Record<string, Tile>,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
): Vec2[] {
  if (sx === tx && sy === ty) return [];
  if (!inBounds(mapSize, tx, ty) || !inBounds(mapSize, sx, sy)) return [];

  const id = (x: number, y: number) => x + y * mapSize;
  const open: { x: number; y: number; f: number }[] = [
    { x: sx, y: sy, f: Math.abs(tx - sx) + Math.abs(ty - sy) },
  ];
  const came = new Map<number, number>();
  const gScore = new Map<number, number>([[id(sx, sy), 0]]);
  const closed = new Set<number>();

  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[best].f) best = i;
    }
    const current = open.splice(best, 1)[0];
    const ck = id(current.x, current.y);
    if (closed.has(ck)) continue;
    closed.add(ck);

    if (current.x === tx && current.y === ty) {
      const path: Vec2[] = [];
      let k = ck;
      while (came.has(k)) {
        const x = k % mapSize;
        const y = Math.floor(k / mapSize);
        path.push({ x, y });
        k = came.get(k)!;
      }
      path.reverse();
      return path;
    }

    for (const [dx, dy] of DIRS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (!inBounds(mapSize, nx, ny)) continue;
      const nk = id(nx, ny);
      if (closed.has(nk)) continue;
      const tentative = (gScore.get(ck) ?? Infinity) + moveCost(tiles, nx, ny);
      if (tentative >= (gScore.get(nk) ?? Infinity)) continue;
      came.set(nk, ck);
      gScore.set(nk, tentative);
      const f = tentative + Math.abs(nx - tx) + Math.abs(ny - ty);
      open.push({ x: nx, y: ny, f });
    }
  }

  return [];
}

export function nearestPlayerHq(
  tiles: Record<string, Tile>,
  x: number,
  y: number,
): Vec2 | null {
  let best: Vec2 | null = null;
  let bestDist = Infinity;
  for (const [key, tile] of Object.entries(tiles)) {
    if (tile.type !== "hq" || tile.owner !== "player") continue;
    const comma = key.indexOf(",");
    const hx = Number(key.slice(0, comma));
    const hy = Number(key.slice(comma + 1));
    const dist = Math.abs(hx - x) + Math.abs(hy - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = { x: hx, y: hy };
    }
  }
  return best;
}
