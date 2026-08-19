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

export const TILE_LABEL: Record<TileType, string> = {
  empty: "空地",
  house: "居民区",
  shop: "商业区",
  wall: "城墙",
  barracks: "军营",
  hq: "大本营",
};

export const OWNER_LABEL = {
  player: "玩家",
  enemy: "敌军",
  neutral: "无主",
} as const;

export const INCOME_PER_LEVEL: Record<TileType, number> = {
  empty: 0,
  house: 2.2,
  shop: 5.4,
  wall: 0,
  barracks: 0,
  hq: 3,
};

export const TROOPS_PER_LEVEL: Record<TileType, number> = {
  empty: 0,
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

export const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
