import {
  MAP_SIZE,
  STARTING_MONEY,
  STARTING_RESERVES,
} from "./constants";
import { tileKey } from "./grid";
import type { GameState, Tile } from "./types";

export function createInitialState(): GameState {
  const tiles: Record<string, Tile> = {};
  const mid = MAP_SIZE / 2;
  for (let x = mid - 1; x <= mid; x++) {
    for (let y = mid - 1; y <= mid; y++) {
      tiles[tileKey(x, y)] = {
        type: "hq",
        level: 1,
        owner: "player",
        garrison: 14,
      };
    }
  }

  return {
    mapSize: MAP_SIZE,
    tiles,
    armies: [],
    money: STARTING_MONEY,
    reserves: STARTING_RESERVES,
    time: 0,
    tick: 0,
    paused: true,
    lastWaveAt: 0,
    wave: 0,
    status: "playing",
    selected: { x: mid, y: mid },
    commandMode: { type: "none" },
    nextArmyId: 1,
  };
}
