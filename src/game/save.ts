import { SAVE_VERSION } from "./constants";
import { createInitialState } from "./createState";
import type { GameState, SaveFile, SaveMeta } from "./types";

export const SAVE_SLOTS = ["1", "2", "3"] as const;
export const AUTOSAVE_ID = "auto";

const KEY_PREFIX = "polis-save-";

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
  };
}

export function serializeState(state: GameState): string {
  const file: SaveFile = {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    state: sanitizeState(state),
  };
  return JSON.stringify(file);
}

export function parseSave(raw: string): SaveFile | null {
  try {
    const parsed = JSON.parse(raw) as SaveFile;
    if (parsed.version !== SAVE_VERSION || !parsed.state) return null;
    if (typeof parsed.state.mapSize !== "number") return null;
    parsed.state.commandMode = { type: "none" };
    parsed.state.tiles = parsed.state.tiles ?? {};
    parsed.state.armies = parsed.state.armies ?? [];
    return parsed;
  } catch {
    return null;
  }
}

export function writeSlot(id: string, state: GameState): boolean {
  try {
    localStorage.setItem(storageKey(id), serializeState(state));
    return true;
  } catch {
    return false;
  }
}

export function readSlot(id: string): SaveFile | null {
  const raw = localStorage.getItem(storageKey(id));
  if (!raw) return null;
  return parseSave(raw);
}

export function slotMeta(id: string): SaveMeta | null {
  const file = readSlot(id);
  if (!file) return null;
  return {
    id,
    savedAt: file.savedAt,
    time: file.state.time,
    money: file.state.money,
    wave: file.state.wave,
    status: file.state.status,
  };
}

export function allSlotMeta(): SaveMeta[] {
  return [...SAVE_SLOTS, AUTOSAVE_ID].flatMap((id) => {
    const meta = slotMeta(id);
    return meta ? [meta] : [];
  });
}

export function applyLoadedState(file: SaveFile): GameState {
  const fresh = createInitialState();
  return {
    ...fresh,
    ...file.state,
    commandMode: { type: "none" },
  };
}

export function downloadSave(state: GameState): void {
  const blob = new Blob([serializeState(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `polis-${Date.now()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function readSaveFile(file: File): Promise<SaveFile | null> {
  const text = await file.text();
  return parseSave(text);
}
