import {
  ARMY_PAY_MIN,
  HOUSE_CAP,
  HOUSE_TAX_DEFAULT,
  MANOR_HOLD,
  PERSON_INCOME_MAX,
  PERSON_INCOME_MIN,
  SHOP_TAX_DEFAULT,
} from "./constants";
import type { EconomyView, GameState, Tile } from "./types";

function busyCount(state: GameState): number {
  return state.clearingJobs.reduce((sum, job) => sum + job.workers, 0);
}

type Band = { lo: number; hi: number; severity: number };

const BANDS: Band[] = [
  { lo: 70, hi: 79, severity: 0 },
  { lo: 60, hi: 69, severity: 1 },
  { lo: 50, hi: 59, severity: 2 },
  { lo: 30, hi: 49, severity: 3 },
  { lo: 10, hi: 29, severity: 4 },
  { lo: 1, hi: 9, severity: 5 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function rollIncome(): number {
  return PERSON_INCOME_MIN + Math.random() * (PERSON_INCOME_MAX - PERSON_INCOME_MIN);
}

export function playerHouses(state: GameState): Array<{ key: string; tile: Tile }> {
  const list: Array<{ key: string; tile: Tile }> = [];
  for (const [key, tile] of Object.entries(state.tiles)) {
    if (tile.owner === "player" && tile.type === "house") list.push({ key, tile });
  }
  return list;
}

export function housingCap(state: GameState): number {
  return playerHouses(state).length * HOUSE_CAP;
}

export function hasShops(state: GameState): boolean {
  return Object.values(state.tiles).some(
    (tile) => tile.owner === "player" && tile.type === "shop",
  );
}

export function soldierCount(state: GameState): number {
  let n = Math.max(0, Math.floor(state.reserves));
  for (const tile of Object.values(state.tiles)) {
    if (tile.owner === "player") n += Math.floor(tile.garrison);
  }
  for (const army of state.armies) {
    if (army.owner === "player") n += Math.floor(army.troops);
  }
  return n;
}

export function houseTaxBand(tax: number): Band {
  if (tax < 5) return BANDS[0];
  if (tax < 10) return BANDS[1];
  if (tax < 20) return BANDS[2];
  if (tax < 30) return BANDS[3];
  if (tax < 50) return BANDS[4];
  return BANDS[5];
}

export function shopTaxBand(tax: number): Band {
  if (tax < 20) return BANDS[0];
  if (tax < 25) return BANDS[1];
  if (tax < 35) return BANDS[2];
  if (tax < 45) return BANDS[3];
  if (tax < 65) return BANDS[4];
  return BANDS[5];
}

export function happinessTarget(state: GameState): Band {
  const house = houseTaxBand(state.houseTax);
  if (!hasShops(state)) return house;
  const shop = shopTaxBand(state.shopTax);
  if (house.severity === 0 && shop.severity === 0) {
    return { lo: 70, hi: 84, severity: 0 };
  }
  const worse = house.severity >= shop.severity ? house : shop;
  if (house.severity >= 3 && shop.severity >= 3) {
    const next = Math.min(5, worse.severity + 1);
    return BANDS[next];
  }
  return worse;
}

function syncAvailable(state: GameState): void {
  const busy = busyCount(state);
  state.civilians = Math.max(0, Math.floor(state.population) - busy);
}

function shrinkHouses(state: GameState, amount: number): void {
  let left = amount;
  const houses = playerHouses(state);
  while (left > 0.0001 && houses.length > 0) {
    const filled = houses.filter((item) => (item.tile.population ?? 0) > 0);
    if (filled.length === 0) break;
    const pick = filled[Math.floor(Math.random() * filled.length)];
    const have = pick.tile.population ?? 0;
    const take = Math.min(have, left);
    pick.tile.population = have - take;
    left -= take;
  }
}

function growHouses(state: GameState, amount: number): void {
  let left = amount;
  const houses = playerHouses(state);
  while (left > 0.0001 && houses.length > 0) {
    const roomy = houses.filter((item) => (item.tile.population ?? 0) < HOUSE_CAP);
    if (roomy.length === 0) break;
    const under80 = roomy.filter((item) => (item.tile.population ?? 0) < HOUSE_CAP * 0.8);
    const pool = under80.length > 0 ? under80 : roomy;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const have = pick.tile.population ?? 0;
    const room = HOUSE_CAP - have;
    const add = Math.min(room, left);
    pick.tile.population = have + add;
    left -= add;
  }
}

function growthRate(occupancy: number, happiness: number): number {
  let lo = -3;
  let hi = 0;
  if (occupancy < 0.3) {
    lo = 1;
    hi = 3;
  } else if (occupancy < 0.5) {
    lo = 0.5;
    hi = 2;
  } else if (occupancy < 0.8) {
    lo = -0.5;
    hi = 0.5;
  }
  let rate = rand(lo, hi);
  if (happiness > 60) rate += (happiness - 60) * 0.1;
  if (happiness < 50) rate -= (50 - happiness) * 0.1;
  if (occupancy < 0.1 && rate < 0) rate = 0;
  return rate;
}

function settleHappiness(state: GameState): void {
  const target = happinessTarget(state);
  const h = state.happiness;
  if (h >= target.lo && h <= target.hi) {
    const mag = Math.random() < 0.5 ? 1 : 2;
    const dir = Math.random() < 0.5 ? 1 : -1;
    state.happiness = clamp(h + mag * dir, target.lo, target.hi);
    return;
  }
  const gap = h < target.lo ? target.lo - h : h - target.hi;
  const days = 5 + clamp(gap / 80, 0, 1) * 5;
  const step = Math.max(1, Math.round(gap / days));
  if (h < target.lo) state.happiness = Math.min(target.lo, h + step);
  else state.happiness = Math.max(target.hi, h - step);
}

export function taxIncomeEstimate(state: GameState): number {
  let gross = 0;
  for (const { tile } of playerHouses(state)) {
    const heads = Math.floor(tile.population ?? 0);
    gross += heads * (tile.incomePerPerson ?? PERSON_INCOME_MIN);
  }
  return gross * (state.houseTax / 100);
}

function settleMoney(state: GameState): void {
  state.money += Math.floor(taxIncomeEstimate(state));
  const soldiers = soldierCount(state);
  const pay = clampArmyPay(state, state.armyPay);
  const cost = Math.min(state.money, pay * soldiers);
  state.money = Math.max(0, state.money - cost);
}

function settlePopulation(state: GameState): void {
  const cap = housingCap(state);
  if (cap <= 0) return;
  const occ = state.population / cap;
  const rate = growthRate(occ, state.happiness);
  const delta = (cap * rate) / 100;
  const busy = busyCount(state);
  let next = state.population + delta;
  if (delta < 0) {
    next = Math.max(busy, next);
    if (occ < 0.1) next = state.population;
  }
  next = Math.max(0, next);
  if (next > cap) next = Math.max(cap, busy);
  const change = next - state.population;
  state.population = next;
  if (change > 0) growHouses(state, change);
  else if (change < 0) shrinkHouses(state, -change);
  syncAvailable(state);
}

export function settleOneDay(state: GameState): void {
  settleHappiness(state);
  settleMoney(state);
  settlePopulation(state);
}

export function settleElapsedDays(state: GameState): void {
  const today = Math.max(1, Math.floor(state.time));
  while (state.lastSettledDay < today) {
    state.lastSettledDay += 1;
    settleOneDay(state);
  }
}

export function onHouseBuilt(state: GameState, tile: Tile): void {
  tile.incomePerPerson = rollIncome();
  tile.population = 0;
  if (state.manorHold > 0) {
    tile.population = state.manorHold;
    state.manorHold = 0;
  }
}

export function returnWorkers(state: GameState, workers: number): void {
  const busy = busyCount(state);
  const cap = housingCap(state);
  if (cap <= 0) {
    state.civilians += workers;
    return;
  }
  const room = cap - (state.civilians + busy);
  const add = Math.max(0, Math.min(workers, Math.floor(room)));
  state.civilians += add;
  const lost = workers - add;
  if (lost > 0) {
    state.population = Math.max(busy + state.civilians, state.population - lost);
    shrinkHouses(state, lost);
  }
  syncAvailable(state);
}

export function maxArmyPay(state: GameState): number {
  const soldiers = soldierCount(state);
  const money = Math.max(0, Math.floor(state.money));
  if (soldiers <= 0) return Math.max(ARMY_PAY_MIN, money || ARMY_PAY_MIN);
  return Math.max(ARMY_PAY_MIN, Math.floor(money / soldiers) || ARMY_PAY_MIN);
}

export function economyView(state: GameState): EconomyView {
  const soldiers = soldierCount(state);
  const pay = clampArmyPay(state, state.armyPay);
  return {
    houseTax: state.houseTax,
    shopTax: state.shopTax,
    armyPay: pay,
    hasShops: hasShops(state),
    soldiers,
    housingCap: housingCap(state),
    populationShown: Math.floor(state.population),
    taxIncomeEstimate: Math.floor(taxIncomeEstimate(state)),
    armyPayCap: maxArmyPay(state),
    armyPayTotal: Math.floor(pay * soldiers),
    armyPayEach: pay,
  };
}

export function clampHouseTax(value: number): number {
  return clamp(Math.floor(value), 0, 100);
}

export function clampShopTax(value: number): number {
  return clamp(Math.floor(value), 0, 100);
}

export function clampArmyPay(state: GameState, value: number): number {
  return clamp(Math.floor(value), ARMY_PAY_MIN, maxArmyPay(state));
}

export function tileTaxPreview(tile: Tile, houseTax: number) {
  const heads = Math.floor(tile.population ?? 0);
  const per = tile.incomePerPerson ?? 0;
  const gross = heads * per;
  return {
    heads,
    cap: HOUSE_CAP,
    per: Math.floor(per),
    gross: Math.floor(gross),
    tax: Math.floor(gross * (houseTax / 100)),
  };
}

export function normalizeEconomy(state: GameState): void {
  if (typeof state.houseTax !== "number") state.houseTax = HOUSE_TAX_DEFAULT;
  if (typeof state.shopTax !== "number") state.shopTax = SHOP_TAX_DEFAULT;
  if (typeof state.armyPay !== "number") state.armyPay = ARMY_PAY_MIN;
  if (typeof state.population !== "number") {
    state.population = state.civilians + state.clearingJobs.reduce((sum, job) => sum + job.workers, 0);
  }
  if (typeof state.manorHold !== "number") {
    state.manorHold = playerHouses(state).length === 0 ? MANOR_HOLD : 0;
  }
  if (typeof state.lastSettledDay !== "number") {
    state.lastSettledDay = Math.max(1, Math.floor(state.time));
  }
  for (const tile of Object.values(state.tiles)) {
    if (tile.type !== "house" || tile.owner !== "player") continue;
    if (typeof tile.incomePerPerson !== "number") tile.incomePerPerson = rollIncome();
    if (typeof tile.population !== "number") tile.population = 0;
  }
}
