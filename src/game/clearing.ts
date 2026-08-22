import {
  CLEAR_EXPONENT_MAX,
  CLEAR_EXPONENT_MIN,
  CLEAR_MIN_DAYS,
  CLEAR_PAY_EXPONENT_STEP,
  CLEAR_PAY_MIN_PER_WORKER,
  CLEAR_REFERENCE_WORKERS,
  CLEAR_SPEED_BONUS_MAX,
  CLEAR_TIME_SLOWEST_MUL,
  CLEAR_WORKER_EXPONENT,
} from "./constants";
import { tileKey } from "./grid";
import { returnWorkers } from "./economy";
import type { ClearTaskKind, ClearingJob, GameState } from "./types";

export const CLEAR_BASE_DAYS: Record<ClearTaskKind, number> = {
  wild: 10,
};

function clampHappiness(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/** 0 = 最慢，CLEAR_SPEED_BONUS_MAX = 最快；幸福度打底，赏金叠加。 */
export function clearSpeedBonus(happiness: number, payPerWorker: number): number {
  const happinessBonus = (clampHappiness(happiness) / 100) * CLEAR_SPEED_BONUS_MAX;
  const pay = Math.max(CLEAR_PAY_MIN_PER_WORKER, Math.floor(payPerWorker));
  const moneyBonus = Math.max(0, pay - CLEAR_PAY_MIN_PER_WORKER) * CLEAR_PAY_EXPONENT_STEP;
  return Math.min(CLEAR_SPEED_BONUS_MAX, happinessBonus + moneyBonus);
}

/** 等效浮动指数：最快 CLEAR_EXPONENT_MIN，最慢 CLEAR_EXPONENT_MAX。 */
export function clearEffectiveExponent(happiness: number, payPerWorker: number): number {
  const bonus = clearSpeedBonus(happiness, payPerWorker);
  return Math.max(CLEAR_EXPONENT_MIN, CLEAR_EXPONENT_MAX - bonus);
}

/** 最慢 ≈ ×1.5，最快 ≈ ×1.0（对应指数 0.80 → 0.30 区间）。 */
export function clearTimeMultiplier(happiness: number, payPerWorker: number): number {
  return CLEAR_TIME_SLOWEST_MUL - clearSpeedBonus(happiness, payPerWorker);
}

/** 每人赏金上限：再花钱也无法超过最快档（幸福度已满时即为最低赏金）。 */
export function maxPayPerWorker(happiness: number): number {
  const bonus = clearSpeedBonus(happiness, CLEAR_PAY_MIN_PER_WORKER);
  const remaining = CLEAR_SPEED_BONUS_MAX - bonus;
  if (remaining <= 0) return CLEAR_PAY_MIN_PER_WORKER;
  return CLEAR_PAY_MIN_PER_WORKER + Math.ceil(remaining / CLEAR_PAY_EXPONENT_STEP - 1e-9);
}

/** 10 人 · 10 天为基准；人数按 √ 递减；幸福/赏金再乘时间倍率。 */
export function estimateClearDays(
  workers: number,
  happiness: number,
  payPerWorker: number,
  kind: ClearTaskKind = "wild",
): number {
  const baseDays = CLEAR_BASE_DAYS[kind];
  const w = Math.max(1, Math.floor(workers));
  const workerScaled =
    baseDays * Math.pow(CLEAR_REFERENCE_WORKERS / w, CLEAR_WORKER_EXPONENT);
  const scaled = workerScaled * clearTimeMultiplier(happiness, payPerWorker);
  return Math.max(CLEAR_MIN_DAYS, Math.round(scaled * 10) / 10);
}

export function clearingJobAt(
  state: GameState,
  x: number,
  y: number,
): ClearingJob | null {
  const key = tileKey(x, y);
  return state.clearingJobs.find((job) => tileKey(job.x, job.y) === key) ?? null;
}

export function busyCivilians(state: GameState): number {
  return state.clearingJobs.reduce((sum, job) => sum + job.workers, 0);
}

export function advanceClearingJobs(state: GameState, dt: number): void {
  if (state.clearingJobs.length === 0) return;
  const done: ClearingJob[] = [];
  for (const job of state.clearingJobs) {
    job.elapsed += dt;
    if (job.elapsed >= job.totalDays) done.push(job);
  }
  if (done.length === 0) return;
  state.clearingJobs = state.clearingJobs.filter(
    (job) => job.elapsed < job.totalDays,
  );
  for (const job of done) {
    returnWorkers(state, job.workers);
    state.tiles[tileKey(job.x, job.y)] = {
      type: "cleared",
      level: 1,
      owner: "player",
      garrison: 0,
    };
  }
}
