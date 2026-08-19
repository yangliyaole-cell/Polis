import { useEffect, useState } from "react";
import { engine } from "../game/engine";
import type { HudSnapshot } from "../game/types";

export function useHud(): HudSnapshot {
  const [snap, setSnap] = useState(() => engine.getSnapshot());
  useEffect(() => engine.subscribeHud(setSnap), []);
  return snap;
}

export function formatMoney(n: number): string {
  return Math.floor(n).toLocaleString("zh-CN");
}

export function formatTime(t: number): string {
  const s = Math.max(0, Math.floor(t));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function formatStamp(ms: number): string {
  return new Date(ms).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
