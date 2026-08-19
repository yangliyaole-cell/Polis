import { useEffect, useState } from "react";
import { engine } from "../game/engine";
import { dateLocale } from "../i18n/locale";
import type { HudSnapshot } from "../game/types";

export function useHud(): HudSnapshot {
  const [snap, setSnap] = useState(() => engine.getSnapshot());
  useEffect(() => engine.subscribeHud(setSnap), []);
  return snap;
}

export function formatMoney(n: number): string {
  return Math.floor(n).toLocaleString(dateLocale());
}

export function formatDays(time: number): number {
  return Math.max(1, Math.floor(time));
}

export function formatStamp(ms: number): string {
  return new Date(ms).toLocaleString(dateLocale(), {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
