import {
  build,
  cancelCommand,
  formArmy,
  garrison,
  selectTile,
  setArmyDestination,
  togglePause,
  upgrade,
  withdraw,
} from "./commands";
import { createInitialState } from "./createState";
import { canBuildAt, cloneTile, readTile } from "./grid";
import { applyLoadedState, AUTOSAVE_ID, writeSlot } from "./save";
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
  message: string | null = null;
  private messageLeft = 0;
  private hudListeners = new Set<(snap: HudSnapshot) => void>();
  private lastHud = 0;
  private lastAutoSave = 0;
  private lastDefeatFlash = false;

  constructor() {
    this.state = createInitialState();
    this.flash("时间已暂停。先扩张城邦，按空格或点「开始」让时间流动。", 10);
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
      commandMode: this.state.commandMode,
      message: this.message,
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

  flash(message: string, duration = 3.2): void {
    this.message = message;
    this.messageLeft = duration;
    this.notifyHud();
  }

  step(dt: number): void {
    const prevWave = this.state.wave;
    const wasPlaying = this.state.status === "playing";
    if (!this.state.paused && this.state.status === "playing") {
      tick(this.state, dt);
    }

    if (this.state.wave !== prevWave) {
      this.flash(`第 ${this.state.wave} 波敌军从边境杀来`);
    }
    if (this.state.status === "defeat" && wasPlaying && !this.lastDefeatFlash) {
      this.lastDefeatFlash = true;
      this.flash("大本营陷落。请读档或开始新游戏。", 8);
    }
    if (this.message) {
      this.messageLeft -= dt;
      if (this.messageLeft <= 0) this.message = null;
    }

    this.lastHud += dt;
    if (this.lastHud >= 0.12) {
      this.lastHud = 0;
      this.notifyHud();
    }

    this.lastAutoSave += dt;
    if (this.lastAutoSave >= 30) {
      this.lastAutoSave = 0;
      writeSlot(AUTOSAVE_ID, this.state);
    }
  }

  apply(result: CommandResult, successMessage?: string): boolean {
    if (!result.ok) {
      this.flash(result.error ?? "无法完成操作");
      this.notifyHud();
      return false;
    }
    if (successMessage) this.flash(successMessage, 1.8);
    writeSlot(AUTOSAVE_ID, this.state);
    this.notifyHud();
    return true;
  }

  clickTile(x: number, y: number): void {
    if (this.state.commandMode.type === "moveArmy") {
      this.apply(
        setArmyDestination(this.state, this.state.commandMode.armyId, x, y),
        "军队正在移动",
      );
      return;
    }
    selectTile(this.state, x, y);
    this.notifyHud();
  }

  build(type: Buildable): void {
    const sel = this.state.selected;
    if (!sel) {
      this.flash("请先在地图上选择一个地块");
      return;
    }
    this.apply(build(this.state, sel.x, sel.y, type), "建造完成");
  }

  upgrade(): void {
    const sel = this.state.selected;
    if (!sel) return;
    this.apply(upgrade(this.state, sel.x, sel.y), "升级完成");
  }

  garrison(amount: number): void {
    const sel = this.state.selected;
    if (!sel) return;
    this.apply(garrison(this.state, sel.x, sel.y, amount), "驻军完成");
  }

  withdraw(amount: number): void {
    const sel = this.state.selected;
    if (!sel) return;
    this.apply(withdraw(this.state, sel.x, sel.y, amount), "兵力已撤回预备队");
  }

  formArmy(amount: number): void {
    const sel = this.state.selected;
    if (!sel) return;
    const ok = this.apply(formArmy(this.state, sel.x, sel.y, amount));
    if (ok) this.flash("点击地图设定行军目标");
  }

  beginMoveArmy(armyId: string): void {
    this.state.commandMode = { type: "moveArmy", armyId };
    this.flash("点击地图设定行军目标");
    this.notifyHud();
  }

  cancelMode(): void {
    cancelCommand(this.state);
    this.notifyHud();
  }

  togglePause(): void {
    const before = this.state.paused;
    togglePause(this.state);
    if (this.state.paused && !before) writeSlot(AUTOSAVE_ID, this.state);
    this.notifyHud();
  }

  newGame(): void {
    this.state = createInitialState();
    this.flash("新的城邦已建立。建造完成后按空格开始时间流动。", 8);
    this.lastDefeatFlash = false;
    this.notifyHud();
  }

  loadSave(file: SaveFile): void {
    this.state = applyLoadedState(file);
    this.lastDefeatFlash = this.state.status === "defeat";
    this.flash("读档成功");
    this.notifyHud();
  }

  saveToSlot(id: string): boolean {
    const ok = writeSlot(id, this.state);
    this.flash(ok ? `已写入存档 ${id === "auto" ? "自动" : id}` : "存档失败（空间不足？）");
    this.notifyHud();
    return ok;
  }
}

export const engine = new GameEngine();
