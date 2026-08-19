import { messages, type Locale, type MsgKey } from "./messages";

export type { Locale, MsgKey } from "./messages";

export type MsgParams = Record<string, string | number>;

const STORAGE_KEY = "polis-locale";

function readStored(): Locale {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "en" || raw === "zh") return raw;
  } catch {
    /* ignore */
  }
  return "zh";
}

let current: Locale = readStored();
const listeners = new Set<() => void>();

function applyDocument(): void {
  document.documentElement.lang = current === "zh" ? "zh-CN" : "en";
  document.title = messages[current]["doc.title"];
}

applyDocument();

export function getLocale(): Locale {
  return current;
}

export function setLocale(next: Locale): void {
  if (next === current) return;
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* ignore */
  }
  applyDocument();
  for (const listener of listeners) listener();
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function t(key: MsgKey, params?: MsgParams): string {
  let text = messages[current][key] ?? messages.zh[key] ?? key;
  if (!params) return text;
  for (const [name, value] of Object.entries(params)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function dateLocale(): string {
  return current === "zh" ? "zh-CN" : "en-US";
}
