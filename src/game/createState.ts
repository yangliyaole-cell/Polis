import {
  DEFAULT_LORD_NAME,
  LORD_MAX_LIFESPAN,
  LORD_MIN_LIFESPAN,
  MAP_SIZE,
  HOUSE_TAX_DEFAULT,
  MANOR_HOLD,
  SHOP_TAX_DEFAULT,
  ARMY_PAY_MIN,
  STARTING_CIVILIANS,
  STARTING_HAPPINESS,
  STARTING_MONEY,
  STARTING_PRESTIGE,
  STARTING_RESERVES,
} from "./constants";
import { tileKey } from "./grid";
import type { GameState, Tile } from "./types";

function randomLordLifespan(): number {
  return (
    LORD_MIN_LIFESPAN +
    Math.floor(Math.random() * (LORD_MAX_LIFESPAN - LORD_MIN_LIFESPAN + 1))
  );
}

export function createInitialState(): GameState {
  const tiles: Record<string, Tile> = {};
  const cx = Math.floor((MAP_SIZE - 1) / 2);
  const cy = cx;
  tiles[tileKey(cx, cy)] = {
    type: "hq",
    level: 1,
    owner: "player",
    garrison: 0,
  };
  const neighbors: [number, number][] = [
    [cx - 1, cy],
    [cx + 1, cy],
    [cx, cy - 1],
    [cx, cy + 1],
  ];
  for (const [x, y] of neighbors) {
    tiles[tileKey(x, y)] = {
      type: "cleared",
      level: 1,
      owner: "player",
      garrison: 0,
    };
  }

  return {
    mapSize: MAP_SIZE,
    tiles,
    armies: [],
    money: STARTING_MONEY,
    reserves: STARTING_RESERVES,
    civilians: STARTING_CIVILIANS,
    cityName: "",
    lordName: DEFAULT_LORD_NAME,
    lordMaxAge: randomLordLifespan(),
    happiness: STARTING_HAPPINESS,
    prestige: STARTING_PRESTIGE,
    clearingJobs: [],
    houseTax: HOUSE_TAX_DEFAULT,
    shopTax: SHOP_TAX_DEFAULT,
    armyPay: ARMY_PAY_MIN,
    population: MANOR_HOLD,
    manorHold: MANOR_HOLD,
    lastSettledDay: 1,
    time: 1,
    tick: 0,
    paused: false,
    lastWaveAt: 0,
    wave: 0,
    status: "playing",
    selected: { x: cx, y: cy },
    commandMode: { type: "none" },
    nextArmyId: 1,
    activeSlot: null,
  };
}

export function lordAgeYears(time: number): number {
  return 18 + (Math.max(1, time) - 1) / 365;
}
