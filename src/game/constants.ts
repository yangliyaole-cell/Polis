import type { Buildable, TileType } from "./types";

export const MAP_SIZE = 80;
export const TILE_SIZE = 28;
export const SAVE_VERSION = 1;

export const BUILD_COST: Record<Buildable, number> = {
  house: 50,
  shop: 80,
  wall: 30,
  barracks: 120,
};

export const INCOME_PER_LEVEL: Record<TileType, number> = {
  empty: 0,
  cleared: 0,
  house: 2.2,
  shop: 5.4,
  wall: 0,
  barracks: 0,
  hq: 3,
};

export const TROOPS_PER_LEVEL: Record<TileType, number> = {
  empty: 0,
  cleared: 0,
  house: 0,
  shop: 0,
  wall: 0,
  barracks: 0.4,
  hq: 0.12,
};

export const UPGRADE_COST_FACTOR = 1.55;
export const ARMY_SPEED = 1.35;
export const WALL_SPEED = 0.32;
export const COMBAT_DPS = 1.8;
export const WAVE_INTERVAL = 36;
export const STARTING_MONEY = 280;
export const STARTING_RESERVES = 30;
export const STARTING_CIVILIANS = 20;
export const DEFAULT_LORD_NAME = "Someone";
export const CLEAR_REFERENCE_WORKERS = 10;
export const CLEAR_REFERENCE_DAYS = 10;
export const CLEAR_WORKER_EXPONENT = 0.5;
export const CLEAR_EXPONENT_MIN = 0.3;
export const CLEAR_EXPONENT_MAX = 0.8;
export const CLEAR_SPEED_BONUS_MAX = CLEAR_EXPONENT_MAX - CLEAR_EXPONENT_MIN;
export const CLEAR_TIME_SLOWEST_MUL = 1 + CLEAR_SPEED_BONUS_MAX;
export const CLEAR_PAY_MIN_PER_WORKER = 10;
export const CLEAR_PAY_EXPONENT_STEP = 0.01;
export const CLEAR_MIN_DAYS = 1;
export const STARTING_HAPPINESS = 50;
export const STARTING_PRESTIGE = 0;
export const HOUSE_CAP = 100;
export const HOUSE_TAX_DEFAULT = 10;
export const SHOP_TAX_DEFAULT = 25;
export const ARMY_PAY_MIN = 1;
export const PERSON_INCOME_MIN = 5;
export const PERSON_INCOME_MAX = 10;
export const MANOR_HOLD = 20;

export const ZOOM_TILES_DEFAULT = 8;
export const ZOOM_TILES_OUT = 15;
export const ZOOM_TILES_IN = 3;
export const SECONDS_PER_DAY = 2;
export const FAST_SECONDS_PER_DAY = 0.05;
export const TIME_FAST_MUL = Math.round(SECONDS_PER_DAY / FAST_SECONDS_PER_DAY);
export const LORD_START_AGE = 18;
export const LORD_MIN_LIFESPAN = 65;
export const LORD_MAX_LIFESPAN = 85;

export const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
