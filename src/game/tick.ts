import { COMBAT_DPS, INCOME_PER_LEVEL, TROOPS_PER_LEVEL, WAVE_INTERVAL } from "./constants";
import { armyOnTile, readTile } from "./grid";
import { findPath, nearestPlayerHq } from "./path";
import { speedOnTile, wallDefenseMul } from "./commands";
import type { Army, GameState, Tile } from "./types";

function randomEdge(mapSize: number): { x: number; y: number } {
  const side = Math.floor(Math.random() * 4);
  const t = Math.floor(Math.random() * mapSize);
  if (side === 0) return { x: t, y: 0 };
  if (side === 1) return { x: t, y: mapSize - 1 };
  if (side === 2) return { x: 0, y: t };
  return { x: mapSize - 1, y: t };
}

function spawnWave(state: GameState): void {
  state.wave += 1;
  const groups = 1 + Math.floor((state.wave - 1) / 3);
  const troops = 8 + state.wave * 4;
  for (let i = 0; i < groups; i++) {
    let pos = randomEdge(state.mapSize);
    for (let tries = 0; tries < 12; tries++) {
      if (!armyOnTile(state, pos.x, pos.y)) break;
      pos = randomEdge(state.mapSize);
    }
    const army: Army = {
      id: `e-${state.nextArmyId++}`,
      owner: "enemy",
      x: pos.x,
      y: pos.y,
      troops,
      path: [],
      moveProgress: 0,
      retargetIn: 0,
    };
    const hq = nearestPlayerHq(state.tiles, pos.x, pos.y) ?? {
      x: Math.floor(state.mapSize / 2),
      y: Math.floor(state.mapSize / 2),
    };
    army.path = findPath(state.mapSize, state.tiles, pos.x, pos.y, hq.x, hq.y);
    state.armies.push(army);
  }
}

function produce(state: GameState, dt: number): void {
  let money = 0;
  let troops = 0;
  for (const tile of Object.values(state.tiles)) {
    if (tile.owner !== "player") continue;
    const level = Math.max(tile.level, 1);
    money += INCOME_PER_LEVEL[tile.type] * level;
    troops += TROOPS_PER_LEVEL[tile.type] * level;
  }
  state.money += money * dt;
  state.reserves += troops * dt;
}

function armyInCombat(state: GameState, army: Army): boolean {
  const here = readTile(state.tiles, army.x, army.y);
  if (here.garrison > 0 && here.owner !== army.owner && here.type !== "empty") {
    return true;
  }
  for (const other of state.armies) {
    if (other.id === army.id || other.owner === army.owner) continue;
    const dist = Math.abs(other.x - army.x) + Math.abs(other.y - army.y);
    if (dist <= 1) return true;
  }
  return false;
}

function moveArmies(state: GameState, dt: number): void {
  for (const army of state.armies) {
    if (army.owner === "enemy") {
      army.retargetIn -= dt;
      if (army.path.length === 0 || army.retargetIn <= 0) {
        const hq = nearestPlayerHq(state.tiles, army.x, army.y) ?? {
          x: Math.floor(state.mapSize / 2),
          y: Math.floor(state.mapSize / 2),
        };
        army.path = findPath(
          state.mapSize,
          state.tiles,
          army.x,
          army.y,
          hq.x,
          hq.y,
        );
        army.retargetIn = 3.2;
      }
    }

    if (army.path.length === 0) continue;
    if (armyInCombat(state, army)) continue;

    const next = army.path[0];
    const destTile = readTile(state.tiles, next.x, next.y);
    const speed = speedOnTile(destTile);
    army.moveProgress += speed * dt;
    if (army.moveProgress < 1) continue;
    army.moveProgress = 0;
    army.x = next.x;
    army.y = next.y;
    army.path.shift();
  }
}

function fightPair(a: Army, b: Army, dt: number): void {
  const dmgToB = a.troops * COMBAT_DPS * dt;
  const dmgToA = b.troops * COMBAT_DPS * dt;
  a.troops -= dmgToA;
  b.troops -= dmgToB;
}

function fightGarrison(army: Army, tile: Tile, dt: number): void {
  const mul = wallDefenseMul(tile);
  const dmgToGar = army.troops * COMBAT_DPS * dt;
  const dmgToArmy = tile.garrison * COMBAT_DPS * 0.85 * mul * dt;
  tile.garrison -= dmgToGar;
  army.troops -= dmgToArmy;
  if (tile.garrison < 0) tile.garrison = 0;
}

function resolveCombat(state: GameState, dt: number): void {
  const seen = new Set<string>();
  for (let i = 0; i < state.armies.length; i++) {
    const a = state.armies[i];
    for (let j = i + 1; j < state.armies.length; j++) {
      const b = state.armies[j];
      if (a.owner === b.owner) continue;
      const dist = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      if (dist > 1) continue;
      const pairKey = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);
      fightPair(a, b, dt);
    }

    const tile = state.tiles[`${a.x},${a.y}`];
    if (tile && tile.garrison > 0 && tile.owner !== a.owner && tile.type !== "empty") {
      fightGarrison(a, tile, dt);
    }
  }

  state.armies = state.armies.filter((army) => army.troops > 0.5);
  for (const army of state.armies) {
    if (army.troops < 1) army.troops = Math.max(army.troops, 0);
  }
}

function captureTiles(state: GameState): void {
  for (const army of state.armies) {
    const tile = state.tiles[`${army.x},${army.y}`];
    if (!tile || tile.type === "empty") continue;
    if (tile.owner === army.owner) continue;
    if (tile.garrison > 0.5) continue;
    tile.garrison = 0;
    tile.owner = army.owner;
    if (tile.type === "hq" && army.owner === "enemy") {
      state.status = "defeat";
      state.paused = true;
    }
  }
}

export function tick(state: GameState, dt: number): void {
  if (state.status !== "playing") return;
  state.time += dt;
  state.tick += 1;
  produce(state, dt);
  if (state.time - state.lastWaveAt >= WAVE_INTERVAL) {
    spawnWave(state);
    state.lastWaveAt = state.time;
  }
  moveArmies(state, dt);
  resolveCombat(state, dt);
  captureTiles(state);
}
