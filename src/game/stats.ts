import { busyCivilians } from "./clearing";
import type { Buildable, GameState, LevelBreakdown, TerritoryStats } from "./types";

const BLOCK_TYPES: Buildable[] = ["house", "shop", "wall", "barracks"];

function emptyBreakdown(): LevelBreakdown {
  return { total: 0, byLevel: {} };
}

function bumpBreakdown(map: LevelBreakdown, level: number): void {
  map.total += 1;
  map.byLevel[level] = (map.byLevel[level] ?? 0) + 1;
}

export function computeTerritoryStats(state: GameState): TerritoryStats {
  const blocks: TerritoryStats["blocks"] = {
    house: emptyBreakdown(),
    shop: emptyBreakdown(),
    wall: emptyBreakdown(),
    barracks: emptyBreakdown(),
  };
  for (const tile of Object.values(state.tiles)) {
    if (tile.owner !== "player") continue;
    if (BLOCK_TYPES.includes(tile.type as Buildable)) {
      bumpBreakdown(blocks[tile.type as Buildable], Math.max(1, tile.level));
    }
  }
  const busy = busyCivilians(state);
  const available = Math.max(0, Math.floor(state.civilians));
  const total =
    typeof state.population === "number" ? Math.floor(state.population) : available + busy;
  return {
    totalCivilians: total,
    availableCivilians: available,
    busyCivilians: busy,
    military: Math.floor(state.reserves),
    money: Math.floor(state.money),
    happiness: Math.round(state.happiness),
    blocks,
  };
}