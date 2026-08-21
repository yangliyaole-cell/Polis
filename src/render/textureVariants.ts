const TEX = 96;

export type GrassVariant = "pastoral" | "meadow" | "moor";
export type StoneVariant = "plaza-fine" | "plaza-medium" | "courtyard";
export type DirtVariant = "loam" | "sand";

export type TexturePrefs = {
  grass: GrassVariant;
  stone: StoneVariant;
  dirt: DirtVariant;
};

const PREFS_KEY = "polis-texture-prefs";
const DEFAULT_PREFS: TexturePrefs = {
  grass: "meadow",
  stone: "plaza-fine",
  dirt: "loam",
};

export const GRASS_VARIANTS: GrassVariant[] = ["pastoral", "meadow", "moor"];
export const STONE_VARIANTS: StoneVariant[] = [
  "plaza-fine",
  "plaza-medium",
  "courtyard",
];
export const DIRT_VARIANTS: DirtVariant[] = ["loam", "sand"];

export function readTexturePrefs(): TexturePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<TexturePrefs>;
    return {
      grass: GRASS_VARIANTS.includes(parsed.grass as GrassVariant)
        ? (parsed.grass as GrassVariant)
        : DEFAULT_PREFS.grass,
      stone: STONE_VARIANTS.includes(parsed.stone as StoneVariant)
        ? (parsed.stone as StoneVariant)
        : DEFAULT_PREFS.stone,
      dirt: DIRT_VARIANTS.includes(parsed.dirt as DirtVariant)
        ? (parsed.dirt as DirtVariant)
        : DEFAULT_PREFS.dirt,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function writeTexturePrefs(prefs: TexturePrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function canvas(size = TEX): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return c;
}

function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 17.13) * 43758.5453;
  return n - Math.floor(n);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x * freq, y * freq, seed + i * 19) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

function clamp8(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function noiseFill(
  ctx: CanvasRenderingContext2D,
  rng: () => number,
  palette: string[],
  cell: number,
): void {
  for (let y = 0; y < TEX; y += cell) {
    for (let x = 0; x < TEX; x += cell) {
      ctx.fillStyle = palette[Math.floor(rng() * palette.length) % palette.length];
      ctx.fillRect(x, y, cell, cell);
    }
  }
}

function paintMeadowRealistic(ctx: CanvasRenderingContext2D, seed: number): void {
  const img = ctx.createImageData(TEX, TEX);
  for (let y = 0; y < TEX; y++) {
    for (let x = 0; x < TEX; x++) {
      const nx = x / TEX;
      const ny = y / TEX;
      const base = fbm(nx * 5.2, ny * 5.2, seed, 5);
      const detail = fbm(nx * 18 + 2.7, ny * 18 + 1.3, seed + 40, 3);
      const blade = fbm(nx * 34 - ny * 12, nx * 12 + ny * 28, seed + 90, 2);
      const mix = base * 0.55 + detail * 0.3 + blade * 0.15;

      const r = clamp8(48 + mix * 38 + detail * 8);
      const g = clamp8(92 + mix * 52 + base * 12);
      const b = clamp8(38 + mix * 28 + detail * 6);
      const i = (y * TEX + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  ctx.globalAlpha = 0.07;
  ctx.fillStyle = "#1a3018";
  for (let y = 0; y < TEX; y += 2) {
    for (let x = 0; x < TEX; x += 2) {
      if (hash2(x, y, seed) > 0.62) {
        ctx.fillRect(x, y, 1, 2);
      }
    }
  }
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = "#9ec492";
  for (let y = 0; y < TEX; y += 3) {
    for (let x = 0; x < TEX; x += 3) {
      if (hash2(x + 7, y + 3, seed + 5) > 0.78) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  ctx.globalAlpha = 1;
}

export function buildGrass(variant: GrassVariant): HTMLCanvasElement {
  const sheet = canvas();
  const ctx = sheet.getContext("2d");
  if (!ctx) return sheet;
  const seed = variant.charCodeAt(0) * 9973;

  if (variant === "meadow") {
    paintMeadowRealistic(ctx, seed);
    return sheet;
  }

  const rng = seeded(seed);
  const palettes: Record<Exclude<GrassVariant, "meadow">, string[]> = {
    pastoral: ["#3f6b3a", "#456f40", "#3a6336", "#4a7544", "#365832"],
    moor: ["#3a5a38", "#405f3e", "#355435", "#466246", "#325030"],
  };
  noiseFill(ctx, rng, palettes[variant], 3);
  const img = ctx.getImageData(0, 0, TEX, TEX);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = rng() * 14 - 7;
    img.data[i] = clamp8(img.data[i] + n);
    img.data[i + 1] = clamp8(img.data[i + 1] + n * 0.8);
    img.data[i + 2] = clamp8(img.data[i + 2] + n * 0.5);
  }
  ctx.putImageData(img, 0, 0);
  return sheet;
}

function paintDirtWaves(
  ctx: CanvasRenderingContext2D,
  variant: DirtVariant,
  seed: number,
): void {
  const rng = seeded(seed);
  const base: Record<DirtVariant, [number, number, number]> = {
    loam: [168, 132, 72],
    sand: [196, 168, 98],
  };
  const [br, bg, bb] = base[variant];
  ctx.fillStyle = `rgb(${br},${bg},${bb})`;
  ctx.fillRect(0, 0, TEX, TEX);

  const waves = variant === "loam" ? 7 : 9;
  for (let i = 0; i < waves; i++) {
    const y0 = 8 + (i * (TEX - 16)) / waves + (rng() - 0.5) * 6;
    const amp = 3 + rng() * 5;
    const light = rng() > 0.5;
    const freq = 2.2 + rng() * 0.4;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 0; x <= TEX; x += 4) {
      const y = y0 + Math.sin((x / TEX) * Math.PI * freq + i * 1.7) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(TEX, TEX);
    ctx.lineTo(0, TEX);
    ctx.closePath();
    const shade = light ? 22 : -18;
    ctx.fillStyle = `rgb(${clamp8(br + shade)},${clamp8(bg + shade - 4)},${clamp8(bb + shade - 8)})`;
    ctx.globalAlpha = 0.35 + rng() * 0.2;
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  const mounds = variant === "loam" ? 5 : 4;
  for (let i = 0; i < mounds; i++) {
    const cx = 10 + rng() * (TEX - 20);
    const cy = 10 + rng() * (TEX - 20);
    const rx = 10 + rng() * 16;
    const ry = 4 + rng() * 7;
    const lift = 10 + rng() * 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0);
    ctx.fillStyle = `rgba(255, 240, 200, ${0.08 + rng() * 0.08})`;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy - 1, rx * 0.92, ry * 0.85, 0, 0, Math.PI);
    ctx.fillStyle = `rgb(${clamp8(br + lift)},${clamp8(bg + lift - 6)},${clamp8(bb + lift - 10)})`;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = `rgb(${clamp8(br - 20)},${clamp8(bg - 22)},${clamp8(bb - 26)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = variant === "loam" ? "#6a5030" : "#8a7040";
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const y = rng() * TEX;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= TEX; x += 6) {
      ctx.lineTo(x, y + Math.sin(x * 0.28 + i) * 1.8);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function buildDirt(variant: DirtVariant): HTMLCanvasElement {
  const sheet = canvas();
  const ctx = sheet.getContext("2d");
  if (!ctx) return sheet;
  paintDirtWaves(ctx, variant, variant.charCodeAt(0) * 7717);
  return sheet;
}

type StoneSpec = {
  brick: number;
  gap: number;
  period: number;
};

function paintStoneTile(
  ctx: CanvasRenderingContext2D,
  spec: StoneSpec,
  seed: number,
): void {
  const { brick, gap, period } = spec;
  const unit = brick + gap;
  const rng = seeded(seed);

  ctx.fillStyle = "#5c626a";
  ctx.fillRect(0, 0, TEX, TEX);

  const shades = ["#9098a0", "#7a828a", "#a0a8b0", "#686e76", "#989ea6"];
  const rows = Math.ceil(TEX / unit) + 1;
  const cols = Math.ceil(TEX / unit) + 2;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 ? Math.floor(unit / 2) : 0;
    for (let col = -1; col < cols; col++) {
      const ox = col * unit + offset;
      const oy = row * unit;
      if (ox + brick <= 0 || oy + brick <= 0 || ox >= TEX || oy >= TEX) continue;

      ctx.fillStyle = shades[Math.floor(rng() * shades.length)];
      ctx.fillRect(ox, oy, brick, brick);
      ctx.strokeStyle = "rgba(28, 32, 40, 0.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, brick - 1, brick - 1);
    }
  }

  ctx.globalAlpha = 0.06;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, TEX, TEX / 4);
  ctx.globalAlpha = 1;

  void period;
}

export function buildStone(variant: StoneVariant): HTMLCanvasElement {
  const specs: Record<StoneVariant, StoneSpec> = {
    "plaza-fine": { brick: 5, gap: 1, period: 6 },
    "plaza-medium": { brick: 7, gap: 1, period: 8 },
    courtyard: { brick: 9, gap: 2, period: 11 },
  };
  const sheet = canvas();
  const ctx = sheet.getContext("2d");
  if (!ctx) return sheet;
  paintStoneTile(ctx, specs[variant], variant.length * 31337);
  return sheet;
}

export function stoneUnit(_variant: StoneVariant): number {
  return TEX;
}

export function grassLabel(v: GrassVariant, locale: "zh" | "en"): string {
  const zh: Record<GrassVariant, string> = {
    pastoral: "牧野 · 偏暗自然",
    meadow: "草甸 · 均衡",
    moor: "沼原 · 深绿",
  };
  const en: Record<GrassVariant, string> = {
    pastoral: "Pastoral · muted",
    meadow: "Meadow · balanced",
    moor: "Moor · deep green",
  };
  return locale === "zh" ? zh[v] : en[v];
}

export function stoneLabel(v: StoneVariant, locale: "zh" | "en"): string {
  const zh: Record<StoneVariant, string> = {
    "plaza-fine": "广场 · 细砖",
    "plaza-medium": "广场 · 中砖",
    courtyard: "庭院 · 大石板",
  };
  const en: Record<StoneVariant, string> = {
    "plaza-fine": "Plaza · fine",
    "plaza-medium": "Plaza · medium",
    courtyard: "Courtyard · slabs",
  };
  return locale === "zh" ? zh[v] : en[v];
}

export function invalidateTextureCache(): void {
  /* handled in textures.ts */
}
