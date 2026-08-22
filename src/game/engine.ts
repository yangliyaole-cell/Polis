import { DEFAULT_LORD_NAME } from "./constants";
import { subscribeLocale, t, type MsgKey, type MsgParams } from "../i18n/locale";
import {
  build,
  cancelCommand,
  clearLand,
  formArmy,
  garrison,
  renameCity,
  renameLord,
  selectTile,
  setArmyDestination,
  togglePause,
  upgrade,
  withdraw,
} from "./commands";
import { clearingJobAt, estimateClearDays } from "./clearing";
import {
  clampArmyPay,
  clampHouseTax,
  clampShopTax,
  economyView,
  normalizeEconomy,
} from "./economy";
import { FAST_SECONDS_PER_DAY, SECONDS_PER_DAY } from "./constants";
import { createInitialState, lordAgeYears } from "./createState";
import { canBuildAt, canClearAt, cloneTile, readTile } from "./grid";
import { applyLoadedState, writeSlot } from "./save";
import { computeTerritoryStats } from "./stats";
import { tick } from "./tick";
import type {
  Buildable,
  CommandResult,
  GameState,
  HudSnapshot,
  SaveFile,
} from "./types";

const EMPTY_TILE = readTile({}, 0, 0);

export class GameEngine {
  state: GameState;
  private messageKey: MsgKey | null = null;
  private messageParams: MsgParams | undefined;
  private messageLeft = 0;
  private hudListeners = new Set<(snap: HudSnapshot) => void>();
  private lastHud = 0;
  private lastHudDay = 1;
  private lastAutoSave = 0;
  private lastDefeatFlash = false;
  private timeFast = false;
  private cheatMode = false;

  isCheatMode(): boolean {
    return this.cheatMode;
  }

  toggleCheat(): void {
    this.cheatMode = !this.cheatMode;
    if (this.cheatMode) {
      this.state.money = 999_999;
      for (const job of this.state.clearingJobs) {
        job.elapsed = job.totalDays;
      }
      this.flash("flash.cheatOn", 4);
    } else {
      this.flash("flash.cheatOff", 3);
    }
    this.notifyHud();
  }

  getDaysPerSecond(): number {
    return this.timeFast ? 1 / FAST_SECONDS_PER_DAY : 1 / SECONDS_PER_DAY;
  }

  setTimeFast(on: boolean): void {
    if (this.timeFast === on) return;
    this.timeFast = on;
    this.notifyHud();
  }

  constructor() {
    this.state = createInitialState();
    normalizeEconomy(this.state);
    subscribeLocale(() => this.notifyHud());
  }

  getSnapshot(): HudSnapshot {
    const selected = this.state.selected;
    const selectedTile = selected
      ? cloneTile(readTile(this.state.tiles, selected.x, selected.y))
      : cloneTile(EMPTY_TILE);
    const armyOnSelected = selected
      ? (this.state.armies.find(
          (army) => army.x === selected.x && army.y === selected.y,
        ) ?? null)
      : null;
    return {
      money: this.state.money,
      reserves: this.state.reserves,
      paused: this.state.paused,
      time: this.state.time,
      wave: this.state.wave,
      lastWaveAt: this.state.lastWaveAt,
      status: this.state.status,
      selected,
      selectedTile,
      armyOnSelected: armyOnSelected
        ? { ...armyOnSelected, path: [...armyOnSelected.path] }
        : null,
      canBuild: selected
        ? canBuildAt(this.state, selected.x, selected.y)
        : false,
      canSettle: selected
        ? canBuildAt(this.state, selected.x, selected.y, "house")
        : false,
      canClear: selected
        ? canClearAt(this.state, selected.x, selected.y)
        : false,
      civilians: this.state.civilians,
      cityName: this.state.cityName,
      lordName: this.state.lordName || DEFAULT_LORD_NAME,
      lordAge: Math.floor(lordAgeYears(this.state.time)),
      lordMaxAge: this.state.lordMaxAge,
      lordPrestige: Math.round(this.state.prestige),
      days: Math.max(1, Math.floor(this.state.time)),
      territory: computeTerritoryStats(this.state),
      economy: economyView(this.state),
      clearingOnSelected: selected
        ? clearingJobAt(this.state, selected.x, selected.y)
        : null,
      commandMode: this.state.commandMode,
      message: this.messageKey
        ? t(this.messageKey, this.messageParams)
        : null,
    };
  }

  subscribeHud(listener: (snap: HudSnapshot) => void): () => void {
    this.hudListeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.hudListeners.delete(listener);
    };
  }

  notifyHud(): void {
    const snap = this.getSnapshot();
    for (const listener of this.hudListeners) listener(snap);
  }

  flash(key: MsgKey, duration = 3.2, params?: MsgParams): void {
    this.messageKey = key;
    this.messageParams = params;
    this.messageLeft = duration;
    this.notifyHud();
  }

  step(dt: number): void {
    const wasPlaying = this.state.status === "playing";
    if (this.cheatMode) {
      this.state.money = 999_999;
      for (const job of this.state.clearingJobs) {
        job.elapsed = job.totalDays;
      }
    }
    if (!this.state.paused && this.state.status === "playing") {
      tick(this.state, dt, this.getDaysPerSecond());
    }

    if (this.state.status === "defeat" && wasPlaying && !this.lastDefeatFlash) {
      this.lastDefeatFlash = true;
      this.flash("flash.defeat", 8);
    }
    if (this.messageKey) {
      this.messageLeft -= dt;
      if (this.messageLeft <= 0) this.messageKey = null;
    }

    this.lastHud += dt;
    const dayNow = Math.max(1, Math.floor(this.state.time));
    const hudGap = this.timeFast ? 0.03 : 0.12;
    if (this.timeFast && dayNow !== this.lastHudDay) {
      this.lastHudDay = dayNow;
      this.lastHud = 0;
      this.notifyHud();
    } else if (this.lastHud >= hudGap) {
      this.lastHudDay = dayNow;
      this.lastHud = 0;
      this.notifyHud();
    }

    this.lastAutoSave += dt;
    if (this.lastAutoSave >= 30) {
      this.lastAutoSave = 0;
      this.autosave();
    }
  }

  apply(result: CommandResult, successKey?: MsgKey, successParams?: MsgParams): boolean {
    if (!result.ok) {
      this.flash(
        (result.error as MsgKey | undefined) ?? "flash.generic",
        3.2,
        result.errorParams,
      );
      this.notifyHud();
      return false;
    }
    if (successKey) this.flash(successKey, 1.8, successParams);
    this.autosave();
    this.notifyHud();
    return true;
  }

  clickTile(x: number, y: number): void {
    if (this.state.commandMode.type === "moveArmy") {
      this.apply(
        setArmyDestination(this.state, this.state.commandMode.armyId, x, y),
        "flash.moving",
      );
      return;
    }
    selectTile(this.state, x, y);
    this.notifyHud();
  }

  build(type: Buildable): void {
    const sel = this.state.selected;
    if (!sel) {
      this.flash("flash.selectTile");
      return;
    }
    this.apply(build(this.state, sel.x, sel.y, type), "flash.built");
  }

  clearLand(amount: number, payPerWorker: number): void {
    const sel = this.state.selected;
    if (!sel) {
      this.flash("flash.selectTile");
      return;
    }
    const n = Math.floor(amount);
    const pay = Math.floor(payPerWorker);
    const days = estimateClearDays(n, this.state.happiness, pay, "wild");
    this.apply(clearLand(this.state, sel.x, sel.y, n, pay), "flash.clearStarted", {
      n,
      days,
      pay,
    });
  }

  setCityName(name: string): void {
    renameCity(this.state, name);
    this.autosave();
    this.notifyHud();
  }

  setHouseTax(value: number): void {
    this.state.houseTax = clampHouseTax(value);
    this.notifyHud();
  }

  setShopTax(value: number): void {
    this.state.shopTax = clampShopTax(value);
    this.notifyHud();
  }

  setArmyPay(value: number): void {
    this.state.armyPay = clampArmyPay(this.state, value);
    this.notifyHud();
  }

  setLordName(name: string): void {
    renameLord(this.state, name);
    this.autosave();
    this.notifyHud();
  }

  upgrade(): void {
    const sel = this.state.selected;
    if (!sel) return;
    this.apply(upgrade(this.state, sel.x, sel.y), "flash.upgraded");
  }

  garrison(amount: number): void {
    const sel = this.state.selected;
    if (!sel) return;
    this.apply(garrison(this.state, sel.x, sel.y, amount), "flash.garrisoned");
  }

  withdraw(amount: number): void {
    const sel = this.state.selected;
    if (!sel) return;
    this.apply(withdraw(this.state, sel.x, sel.y, amount), "flash.withdrawn");
  }

  formArmy(amount: number): void {
    const sel = this.state.selected;
    if (!sel) return;
    const ok = this.apply(formArmy(this.state, sel.x, sel.y, amount));
    if (ok) this.flash("flash.setDestination");
  }

  beginMoveArmy(armyId: string): void {
    this.state.commandMode = { type: "moveArmy", armyId };
    this.flash("flash.setDestination");
    this.notifyHud();
  }

  cancelMode(): void {
    cancelCommand(this.state);
    this.notifyHud();
  }

  togglePause(): void {
    const before = this.state.paused;
    togglePause(this.state);
    if (this.state.paused && !before) this.autosave();
    this.notifyHud();
  }

  newGame(slotId: string): void {
    this.state = createInitialState();
    this.state.activeSlot = slotId;
    this.state.paused = true;
    this.lastDefeatFlash = false;
    writeSlot(slotId, this.state);
    this.notifyHud();
  }

  finishNewGameIntro(lord: string, city: string): void {
    renameLord(this.state, lord);
    renameCity(this.state, city);
    this.state.paused = false;
    this.flash("flash.newRealm", 6, {
      lord: this.state.lordName.trim(),
      city: this.state.cityName.trim(),
    });
    this.autosave();
    this.notifyHud();
  }

  loadSave(file: SaveFile, slotId: string): void {
    this.state = applyLoadedState(file, slotId);
    this.lastDefeatFlash = this.state.status === "defeat";
    this.flash("flash.loaded");
    this.notifyHud();
  }

  autosave(): boolean {
    const id = this.state.activeSlot;
    if (!id) return false;
    return writeSlot(id, this.state);
  }

  saveToSlot(id: string, silent = false): boolean {
    const ok = writeSlot(id, this.state);
    if (ok) this.state.activeSlot = id;
    if (!silent) {
      if (ok) this.flash("flash.saved", 3.2, { slot: id });
      else this.flash("flash.saveFailed");
      this.notifyHud();
    }
    return ok;
  }
}

export const engine = new GameEngine();
