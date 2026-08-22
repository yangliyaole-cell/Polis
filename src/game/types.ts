export type Owner = "player" | "enemy" | "neutral";

export type TileType = "empty" | "cleared" | "house" | "shop" | "wall" | "barracks" | "hq";

export type Buildable = "house" | "shop" | "wall" | "barracks";

export type GameStatus = "playing" | "defeat";

export type ClearTaskKind = "wild";

export type ClearingJob = {
  x: number;
  y: number;
  workers: number;
  totalDays: number;
  elapsed: number;
  kind: ClearTaskKind;
};

export type LevelBreakdown = {
  total: number;
  byLevel: Record<number, number>;
};

export type TerritoryStats = {
  totalCivilians: number;
  availableCivilians: number;
  busyCivilians: number;
  military: number;
  money: number;
  happiness: number;
  blocks: Record<Buildable, LevelBreakdown>;
};

export type Tile = {
  type: TileType;
  level: number;
  owner: Owner;
  garrison: number;
  population?: number;
  incomePerPerson?: number;
};

export type Vec2 = {
  x: number;
  y: number;
};

export type Army = {
  id: string;
  owner: Owner;
  x: number;
  y: number;
  troops: number;
  path: Vec2[];
  moveProgress: number;
  retargetIn: number;
};

export type CommandMode =
  | { type: "none" }
  | { type: "moveArmy"; armyId: string };

export type GameState = {
  mapSize: number;
  tiles: Record<string, Tile>;
  armies: Army[];
  money: number;
  reserves: number;
  time: number;
  tick: number;
  paused: boolean;
  lastWaveAt: number;
  wave: number;
  status: GameStatus;
  selected: Vec2 | null;
  commandMode: CommandMode;
  nextArmyId: number;
  activeSlot: string | null;
  civilians: number;
  cityName: string;
  lordName: string;
  lordMaxAge: number;
  happiness: number;
  prestige: number;
  clearingJobs: ClearingJob[];
  houseTax: number;
  shopTax: number;
  armyPay: number;
  population: number;
  manorHold: number;
  lastSettledDay: number;
};

export type EconomyView = {
  houseTax: number;
  shopTax: number;
  armyPay: number;
  hasShops: boolean;
  soldiers: number;
  housingCap: number;
  populationShown: number;
  taxIncomeEstimate: number;
  armyPayCap: number;
  armyPayTotal: number;
  armyPayEach: number;
};

export type HudSnapshot = {
  money: number;
  reserves: number;
  paused: boolean;
  time: number;
  wave: number;
  lastWaveAt: number;
  status: GameStatus;
  selected: Vec2 | null;
  selectedTile: Tile;
  armyOnSelected: Army | null;
  canBuild: boolean;
  canSettle: boolean;
  canClear: boolean;
  civilians: number;
  cityName: string;
  lordName: string;
  lordAge: number;
  lordMaxAge: number;
  lordPrestige: number;
  days: number;
  territory: TerritoryStats;
  economy: EconomyView;
  clearingOnSelected: ClearingJob | null;
  commandMode: CommandMode;
  message: string | null;
};

export type CommandResult = {
  ok: boolean;
  error?: string;
  errorParams?: Record<string, string | number>;
};

export type SaveFile = {
  version: number;
  savedAt: number;
  name: string;
  state: GameState;
};

export type SaveMeta = {
  id: string;
  name: string;
  savedAt: number;
  time: number;
  money: number;
  wave: number;
  status: GameStatus;
};
