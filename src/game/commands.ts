import { onHouseBuilt } from "./economy";
import { estimateClearDays, maxPayPerWorker } from "./clearing";
import { t, type MsgKey, type MsgParams } from "../i18n/locale";
import {
  ARMY_SPEED,
  BUILD_COST,
  CLEAR_PAY_MIN_PER_WORKER,
  INCOME_PER_LEVEL,
  TROOPS_PER_LEVEL,
  UPGRADE_COST_FACTOR,
  WALL_SPEED,
} from "./constants";
import {
  armyOnTile,
  canBuildAt,
  canClearAt,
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
  TileType,
} from "./types";

function fail(error: MsgKey, errorParams?: MsgParams): CommandResult {
  return { ok: false, error, errorParams };
}

function ok(): CommandResult {
  return { ok: true };
}

function playing(state: GameState): CommandResult | null {
  if (state.status !== "playing") return fail("err.fallen");
  return null;
}

export function upgradeCost(tile: Tile): number {
  if (tile.type === "empty" || tile.type === "cleared") return 0;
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
  if (!canBuildAt(state, x, y, type)) {
    if (type === "house" || type === "shop") {
      const tile = state.tiles[`${x},${y}`];
      if (tile?.type === "cleared" && tile.owner === "player") {
        return fail("err.needSettlement");
      }
    }
    return fail("err.needCleared");
  }
  const cost = BUILD_COST[type];
  if (state.money < cost) return fail("err.noMoney", { cost });
  state.money -= cost;
  state.tiles[`${x},${y}`] = {
    type,
    level: 1,
    owner: "player",
    garrison: 0,
  };
  if (type === "house") onHouseBuilt(state, state.tiles[`${x},${y}`]);
  return ok();
}

export function clearLand(
  state: GameState,
  x: number,
  y: number,
  amount: number,
  payPerWorker: number,
): CommandResult {
  const blocked = playing(state);
  if (blocked) return blocked;
  if (!canClearAt(state, x, y)) return fail("err.cannotClear");
  const n = Math.floor(amount);
  if (n <= 0) return fail("err.clearAmount");
  if (state.civilians < n) return fail("err.noCivilians");
  const pay = Math.floor(payPerWorker);
  if (pay < CLEAR_PAY_MIN_PER_WORKER) {
    return fail("err.clearPayMin", { min: CLEAR_PAY_MIN_PER_WORKER });
  }
  const payCap = maxPayPerWorker(state.happiness);
  if (pay > payCap) return fail("err.clearPayMax", { max: payCap });
  const totalCost = pay * n;
  if (state.money < totalCost) return fail("err.noMoney", { cost: totalCost });
  const totalDays = estimateClearDays(n, state.happiness, pay, "wild");
  state.money -= totalCost;
  state.civilians -= n;
  state.clearingJobs.push({
    x,
    y,
    workers: n,
    totalDays,
    elapsed: 0,
    kind: "wild",
  });
  return ok();
}

export function renameCity(state: GameState, name: string): void {
  state.cityName = name.trim();
}

export function renameLord(state: GameState, name: string): void {
  const next = name.trim();
  state.lordName = next || "Someone";
}

export function upgrade(state: GameState, x: number, y: number): CommandResult {
  const blocked = playing(state);
  if (blocked) return blocked;
  const tile = state.tiles[`${x},${y}`];
  if (!tile || tile.owner !== "player" || tile.type === "empty" || tile.type === "cleared") {
    return fail("err.upgradeOwn");
  }
  if (tile.level >= 5) return fail("err.maxLevel");
  const cost = upgradeCost(tile);
  if (state.money < cost) return fail("err.noMoney", { cost });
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
  if (!isPlayerOwned(state, x, y)) return fail("err.garrisonOwn");
  const tile = state.tiles[`${x},${y}`];
  if (!tile || tile.type === "empty") return fail("err.garrisonEmpty");
  const n = Math.floor(amount);
  if (n <= 0) return fail("err.garrisonAmount");
  if (state.reserves < n) return fail("err.noReserves");
  const cap = maxGarrison(tile);
  const room = cap - tile.garrison;
  if (room <= 0) return fail("err.garrisonFull");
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
  if (!isPlayerOwned(state, x, y)) return fail("err.withdrawOwn");
  const tile = state.tiles[`${x},${y}`];
  if (!tile) return fail("err.noGarrisonHere");
  const n = Math.min(Math.floor(amount), Math.floor(tile.garrison));
  if (n <= 0) return fail("err.nothingToWithdraw");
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
  if (!inBounds(state.mapSize, x, y)) return fail("err.outOfMap");
  if (!isPlayerOwned(state, x, y) && !armyOnTile(state, x, y)) {
    return fail("err.formOwn");
  }
  const n = Math.floor(amount);
  if (n <= 0) return fail("err.formAmount");
  const tile = state.tiles[`${x},${y}`];
  let taken = 0;
  if (tile && tile.owner === "player" && tile.garrison >= n) {
    tile.garrison -= n;
    taken = n;
  } else if (state.reserves >= n) {
    state.reserves -= n;
    taken = n;
  } else {
    return fail("err.noTroops");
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
  if (!inBounds(state.mapSize, x, y)) return fail("err.targetOut");
  const army = state.armies.find((item) => item.id === armyId);
  if (!army || army.owner !== "player") return fail("err.noArmy");
  army.path = findPath(state.mapSize, state.tiles, army.x, army.y, x, y);
  army.moveProgress = 0;
  state.commandMode = { type: "none" };
  if (army.path.length === 0 && (army.x !== x || army.y !== y)) {
    return fail("err.unreachable");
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

const TYPE_KEY: Record<TileType, MsgKey> = {
  empty: "type.empty",
  cleared: "type.cleared",
  house: "type.house",
  shop: "type.shop",
  wall: "type.wall",
  barracks: "type.barracks",
  hq: "type.hq",
};

export function incomePreview(tile: Tile): string {
  if (tile.owner !== "player") return t("tile.dash");
  const money = INCOME_PER_LEVEL[tile.type] * Math.max(tile.level, 1);
  const troops = TROOPS_PER_LEVEL[tile.type] * Math.max(tile.level, 1);
  const bits: string[] = [];
  if (money > 0) bits.push(t("income.money", { n: money.toFixed(1) }));
  if (troops > 0) bits.push(t("income.troops", { n: troops.toFixed(2) }));
  if (tile.type === "wall") bits.push(t("income.wallCap", { n: maxGarrison(tile) }));
  return bits.length > 0 ? bits.join(" · ") : t("income.none");
}

export function tileTitle(tile: Tile): string {
  return t(TYPE_KEY[tile.type]);
}

export function speedOnTile(tile: Tile): number {
  return tile.type === "wall" ? WALL_SPEED : ARMY_SPEED;
}

export function wallDefenseMul(tile: Tile): number {
  return tile.type === "wall" ? 1.55 : 1;
}
