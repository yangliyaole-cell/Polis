import {
  ARMY_SPEED,
  BUILD_COST,
  INCOME_PER_LEVEL,
  TILE_LABEL,
  TROOPS_PER_LEVEL,
  UPGRADE_COST_FACTOR,
  WALL_SPEED,
} from "./constants";
import {
  armyOnTile,
  canBuildAt,
  inBounds,
  isPlayerOwned,
  maxGarrison,
} from "./grid";
import { findPath } from "./path";
import type {
  Army,
  Buildable,
  CommandResult,
  GameState,
  Tile,
} from "./types";

function fail(error: string): CommandResult {
  return { ok: false, error };
}

function ok(): CommandResult {
  return { ok: true };
}

function playing(state: GameState): CommandResult | null {
  if (state.status !== "playing") return fail("城邦已经陷落，请读档或开新局");
  return null;
}

export function upgradeCost(tile: Tile): number {
  if (tile.type === "empty") return 0;
  const base = tile.type === "hq" ? 150 : BUILD_COST[tile.type as Buildable];
  return Math.ceil(base * Math.pow(UPGRADE_COST_FACTOR, tile.level));
}

export function build(
  state: GameState,
  x: number,
  y: number,
  type: Buildable,
): CommandResult {
  const blocked = playing(state);
  if (blocked) return blocked;
  if (!canBuildAt(state, x, y)) return fail("只能在己方地块的相邻空地上建造");
  const cost = BUILD_COST[type];
  if (state.money < cost) return fail(`金钱不足（需要 ${cost}）`);
  state.money -= cost;
  state.tiles[`${x},${y}`] = {
    type,
    level: 1,
    owner: "player",
    garrison: 0,
  };
  return ok();
}

export function upgrade(state: GameState, x: number, y: number): CommandResult {
  const blocked = playing(state);
  if (blocked) return blocked;
  const tile = state.tiles[`${x},${y}`];
  if (!tile || tile.owner !== "player" || tile.type === "empty") {
    return fail("只能升级己方建筑");
  }
  if (tile.level >= 5) return fail("已达最高等级");
  const cost = upgradeCost(tile);
  if (state.money < cost) return fail(`金钱不足（需要 ${cost}）`);
  state.money -= cost;
  tile.level += 1;
  return ok();
}

export function garrison(
  state: GameState,
  x: number,
  y: number,
  amount: number,
): CommandResult {
  const blocked = playing(state);
  if (blocked) return blocked;
  if (!isPlayerOwned(state, x, y)) return fail("只能驻扎在己方地块");
  const tile = state.tiles[`${x},${y}`];
  if (!tile || tile.type === "empty") return fail("空地无法驻军");
  const n = Math.floor(amount);
  if (n <= 0) return fail("请输入驻军数量");
  if (state.reserves < n) return fail("预备兵不足");
  const cap = maxGarrison(tile);
  const room = cap - tile.garrison;
  if (room <= 0) return fail("该地块驻军已满");
  const moved = Math.min(n, room);
  state.reserves -= moved;
  tile.garrison += moved;
  return ok();
}

export function withdraw(
  state: GameState,
  x: number,
  y: number,
  amount: number,
): CommandResult {
  const blocked = playing(state);
  if (blocked) return blocked;
  if (!isPlayerOwned(state, x, y)) return fail("只能从己方地块撤军");
  const tile = state.tiles[`${x},${y}`];
  if (!tile) return fail("这里没有驻军");
  const n = Math.min(Math.floor(amount), Math.floor(tile.garrison));
  if (n <= 0) return fail("没有可撤回的兵力");
  tile.garrison -= n;
  state.reserves += n;
  return ok();
}

export function formArmy(
  state: GameState,
  x: number,
  y: number,
  amount: number,
): CommandResult {
  const blocked = playing(state);
  if (blocked) return blocked;
  if (!inBounds(state.mapSize, x, y)) return fail("超出地图");
  if (!isPlayerOwned(state, x, y) && !armyOnTile(state, x, y)) {
    return fail("只能从己方地块出兵");
  }
  const n = Math.floor(amount);
  if (n <= 0) return fail("请输入出兵数量");
  const tile = state.tiles[`${x},${y}`];
  let taken = 0;
  if (tile && tile.owner === "player" && tile.garrison >= n) {
    tile.garrison -= n;
    taken = n;
  } else if (state.reserves >= n) {
    state.reserves -= n;
    taken = n;
  } else {
    return fail("兵力不足（优先消耗驻军，也可使用预备兵）");
  }

  const army: Army = {
    id: `p-${state.nextArmyId++}`,
    owner: "player",
    x,
    y,
    troops: taken,
    path: [],
    moveProgress: 0,
    retargetIn: 0,
  };
  state.armies.push(army);
  state.commandMode = { type: "moveArmy", armyId: army.id };
  return ok();
}

export function setArmyDestination(
  state: GameState,
  armyId: string,
  x: number,
  y: number,
): CommandResult {
  const blocked = playing(state);
  if (blocked) return blocked;
  if (!inBounds(state.mapSize, x, y)) return fail("目标超出地图");
  const army = state.armies.find((item) => item.id === armyId);
  if (!army || army.owner !== "player") return fail("没有选中的军队");
  army.path = findPath(state.mapSize, state.tiles, army.x, army.y, x, y);
  army.moveProgress = 0;
  state.commandMode = { type: "none" };
  if (army.path.length === 0 && (army.x !== x || army.y !== y)) {
    return fail("无法到达目标");
  }
  return ok();
}

export function cancelCommand(state: GameState): void {
  state.commandMode = { type: "none" };
}

export function selectTile(state: GameState, x: number, y: number): void {
  if (!inBounds(state.mapSize, x, y)) {
    state.selected = null;
    return;
  }
  state.selected = { x, y };
}

export function togglePause(state: GameState): void {
  if (state.status !== "playing") return;
  state.paused = !state.paused;
}

export function incomePreview(tile: Tile): string {
  if (tile.owner !== "player") return "—";
  const money = INCOME_PER_LEVEL[tile.type] * Math.max(tile.level, 1);
  const troops = TROOPS_PER_LEVEL[tile.type] * Math.max(tile.level, 1);
  const bits: string[] = [];
  if (money > 0) bits.push(`+${money.toFixed(1)} 金/秒`);
  if (troops > 0) bits.push(`+${troops.toFixed(2)} 兵/秒`);
  if (tile.type === "wall") bits.push(`驻军上限 ${maxGarrison(tile)}`);
  return bits.length > 0 ? bits.join(" · ") : "无产出";
}

export function tileTitle(tile: Tile): string {
  return TILE_LABEL[tile.type];
}

export function speedOnTile(tile: Tile): number {
  return tile.type === "wall" ? WALL_SPEED : ARMY_SPEED;
}

export function wallDefenseMul(tile: Tile): number {
  return tile.type === "wall" ? 1.55 : 1;
}
