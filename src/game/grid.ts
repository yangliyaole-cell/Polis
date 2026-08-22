import { clearingJobAt } from "./clearing";
import { DIRS } from "./constants";
import type { Buildable, GameState, Tile } from "./types";

const EMPTY_TILE: Tile = {
  type: "empty",
  level: 0,
  owner: "neutral",
  garrison: 0,
};

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function inBounds(mapSize: number, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < mapSize && y < mapSize;
}

export function readTile(
  tiles: Record<string, Tile>,
  x: number,
  y: number,
): Tile {
  return tiles[tileKey(x, y)] ?? EMPTY_TILE;
}

export function isPlayerOwned(state: GameState, x: number, y: number): boolean {
  return readTile(state.tiles, x, y).owner === "player";
}

export function isDeveloped(state: GameState, x: number, y: number): boolean {
  const tile = readTile(state.tiles, x, y);
  if (tile.owner === "player" && tile.type !== "empty") return true;
  return clearingJobAt(state, x, y) !== null;
}

export function isWild(tile: Tile): boolean {
  return tile.type === "empty";
}

export function hasDevelopedNeighbor(state: GameState, x: number, y: number): boolean {
  for (const [dx, dy] of DIRS) {
    if (isDeveloped(state, x + dx, y + dy)) return true;
  }
  return false;
}

export function maxGarrison(tile: Tile): number {
  switch (tile.type) {
    case "wall":
      return 18 + tile.level * 8;
    case "barracks":
      return 28 + tile.level * 10;
    case "hq":
      return 36 + tile.level * 12;
    case "house":
    case "shop":
      return 10 + tile.level * 5;
    default:
      return 0;
  }
}

export function armyOnTile(state: GameState, x: number, y: number) {
  return state.armies.find((army) => army.x === x && army.y === y) ?? null;
}

export function canClearAt(state: GameState, x: number, y: number): boolean {
  if (!inBounds(state.mapSize, x, y)) return false;
  if (clearingJobAt(state, x, y)) return false;
  const tile = readTile(state.tiles, x, y);
  if (!isWild(tile)) return false;
  if (armyOnTile(state, x, y)?.owner === "enemy") return false;
  return hasDevelopedNeighbor(state, x, y);
}

export function isSettlement(type: Tile["type"]): boolean {
  return type === "house" || type === "shop" || type === "hq";
}

export function hasSettlementNeighbor(state: GameState, x: number, y: number): boolean {
  for (const [dx, dy] of DIRS) {
    if (isSettlement(readTile(state.tiles, x + dx, y + dy).type)) return true;
  }
  return false;
}

export function canBuildAt(
  state: GameState,
  x: number,
  y: number,
  type?: Buildable,
): boolean {
  if (!inBounds(state.mapSize, x, y)) return false;
  const tile = readTile(state.tiles, x, y);
  if (tile.type !== "cleared" || tile.owner !== "player") return false;
  if (armyOnTile(state, x, y)?.owner === "enemy") return false;
  if (type === "house" || type === "shop") {
    return hasSettlementNeighbor(state, x, y);
  }
  return true;
}

export function cloneTile(tile: Tile): Tile {
  return {
    type: tile.type,
    level: tile.level,
    owner: tile.owner,
    garrison: tile.garrison,
    population: tile.population,
    incomePerPerson: tile.incomePerPerson,
  };
}
