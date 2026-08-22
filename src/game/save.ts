import { DEFAULT_LORD_NAME, LORD_MAX_LIFESPAN, LORD_MIN_LIFESPAN, SAVE_VERSION, STARTING_CIVILIANS, STARTING_HAPPINESS, STARTING_PRESTIGE } from "./constants";
import { createInitialState } from "./createState";
import { normalizeEconomy } from "./economy";
import type { GameState, SaveFile, SaveMeta } from "./types";

export const MIN_SLOT_COUNT = 4;
const MAX_SLOT_SCAN = 40;
const KEY_PREFIX = "polis-save-";
const LEGACY_AUTO_KEY = `${KEY_PREFIX}auto`;

function storageKey(id: string): string {
  return `${KEY_PREFIX}${id}`;
}

function sanitizeState(state: GameState): GameState {
  return {
    ...state,
    selected: state.selected,
    commandMode: { type: "none" },
    armies: state.armies.map((army) => ({
      ...army,
      path: army.path.map((p) => ({ x: p.x, y: p.y })),
    })),
    tiles: { ...state.tiles },
    clearingJobs: state.clearingJobs.map((job) => ({ ...job })),
  };
}

export function parseSave(raw: string): SaveFile | null {
  try {
    const parsed = JSON.parse(raw) as SaveFile;
    if (!parsed.state || typeof parsed.state.mapSize !== "number") return null;
    parsed.state.commandMode = { type: "none" };
    parsed.state.tiles = parsed.state.tiles ?? {};
    parsed.state.armies = parsed.state.armies ?? [];
    parsed.state.clearingJobs = parsed.state.clearingJobs ?? [];
    parsed.name = typeof parsed.name === "string" ? parsed.name : "";
    return parsed;
  } catch {
    return null;
  }
}

export function readSlot(id: string): SaveFile | null {
  const raw = localStorage.getItem(storageKey(id));
  if (!raw) return null;
  return parseSave(raw);
}

export function writeSlot(id: string, state: GameState, name?: string): boolean {
  try {
    const existing = readSlot(id);
    const file: SaveFile = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      name: (name ?? existing?.name ?? "").trim(),
      state: { ...sanitizeState(state), activeSlot: id },
    };
    localStorage.setItem(storageKey(id), JSON.stringify(file));
    return true;
  } catch {
    return false;
  }
}

export function deleteSlot(id: string): boolean {
  try {
    localStorage.removeItem(storageKey(id));
    return true;
  } catch {
    return false;
  }
}

export function renameSlot(id: string, name: string): boolean {
  const file = readSlot(id);
  if (!file) return false;
  try {
    file.name = name.trim();
    localStorage.setItem(storageKey(id), JSON.stringify(file));
    return true;
  } catch {
    return false;
  }
}

export function slotMeta(id: string): SaveMeta | null {
  const file = readSlot(id);
  if (!file) return null;
  return {
    id,
    name: file.name,
    savedAt: file.savedAt,
    time: file.state.time,
    money: file.state.money,
    wave: file.state.wave,
    status: file.state.status,
  };
}

export function occupiedSlotIds(): string[] {
  const ids: string[] = [];
  for (let i = 1; i <= MAX_SLOT_SCAN; i++) {
    const id = String(i);
    if (readSlot(id)) ids.push(id);
  }
  return ids;
}

export function visibleSlotIds(): string[] {
  const occupied = occupiedSlotIds();
  const maxOccupied = occupied.reduce((max, id) => Math.max(max, Number(id)), 0);
  const count =
    occupied.length === 0
      ? MIN_SLOT_COUNT
      : Math.max(MIN_SLOT_COUNT, maxOccupied + 1);
  return Array.from({ length: count }, (_, i) => String(i + 1));
}

export function firstEmptySlot(): string {
  for (const id of visibleSlotIds()) {
    if (!readSlot(id)) return id;
  }
  const extra = String(occupiedSlotIds().length + 1);
  return extra;
}

export function hasAnySave(): boolean {
  return occupiedSlotIds().length > 0;
}

export function latestSave(): { id: string; file: SaveFile; meta: SaveMeta } | null {
  let best: { id: string; file: SaveFile; meta: SaveMeta } | null = null;
  for (const id of occupiedSlotIds()) {
    const file = readSlot(id);
    const meta = slotMeta(id);
    if (!file || !meta) continue;
    if (!best || file.savedAt > best.file.savedAt) best = { id, file, meta };
  }
  return best;
}

export function applyLoadedState(file: SaveFile, slotId: string): GameState {
  const fresh = createInitialState();
  const loaded = file.state;
  const civilians =
    typeof loaded.civilians === "number" ? loaded.civilians : STARTING_CIVILIANS;
  const cityName = typeof loaded.cityName === "string" ? loaded.cityName : "";
  const lordName =
    typeof loaded.lordName === "string" && loaded.lordName.trim()
      ? loaded.lordName.trim()
      : DEFAULT_LORD_NAME;
  const next: GameState = {
    ...fresh,
    ...loaded,
    civilians,
    cityName,
    lordName,
    lordMaxAge:
      typeof loaded.lordMaxAge === "number"
        ? Math.min(LORD_MAX_LIFESPAN, Math.max(LORD_MIN_LIFESPAN, loaded.lordMaxAge))
        : fresh.lordMaxAge,
    happiness:
      typeof loaded.happiness === "number" ? loaded.happiness : STARTING_HAPPINESS,
    prestige:
      typeof loaded.prestige === "number" ? loaded.prestige : STARTING_PRESTIGE,
    clearingJobs: Array.isArray(loaded.clearingJobs)
      ? loaded.clearingJobs.map((job) => ({ ...job }))
      : [],
    paused: false,
    commandMode: { type: "none" },
    activeSlot: slotId,
  };
  normalizeEconomy(next);
  return next;
}

export function downloadSlot(id: string): boolean {
  const file = readSlot(id);
  if (!file) return false;
  const blob = new Blob([JSON.stringify(file, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const label = file.name.trim() || `slot-${id}`;
  link.download = `polis-${label}.json`;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

export async function readSaveFile(file: File): Promise<SaveFile | null> {
  const text = await file.text();
  return parseSave(text);
}

export function migrateLegacyAutosave(): void {
  try {
    const raw = localStorage.getItem(LEGACY_AUTO_KEY);
    if (!raw) return;
    if (!readSlot("4")) {
      const parsed = parseSave(raw);
      if (parsed) {
        parsed.state.activeSlot = "4";
        localStorage.setItem(storageKey("4"), JSON.stringify(parsed));
      }
    }
    localStorage.removeItem(LEGACY_AUTO_KEY);
  } catch {
    /* ignore */
  }
}
