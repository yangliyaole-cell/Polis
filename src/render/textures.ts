import dirtSrc from "../assets/tiles/dirt-tile.png";
import grassSrc from "../assets/tiles/grass-tile.png";

type TileTextures = {
  grass: HTMLCanvasElement;
  dirt: HTMLCanvasElement;
};

let cache: TileTextures | null = null;
let pngReady = false;
let loading: Promise<void> | null = null;

function loadOne(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(img);
    img.src = src;
  });
}

function blit(img: HTMLImageElement, darken = 1): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, img.naturalWidth || img.width);
  c.height = Math.max(1, img.naturalHeight || img.height);
  const ctx = c.getContext("2d");
  if (ctx && img.width > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.filter = darken < 1 ? `brightness(${darken}) saturate(0.88)` : "none";
    ctx.drawImage(img, 0, 0);
    ctx.filter = "none";
  }
  return c;
}

function fallback(): TileTextures {
  const grass = document.createElement("canvas");
  grass.width = 64;
  grass.height = 64;
  const gctx = grass.getContext("2d");
  if (gctx) {
    gctx.fillStyle = "#4a7a42";
    gctx.fillRect(0, 0, 64, 64);
  }
  const dirt = document.createElement("canvas");
  dirt.width = 64;
  dirt.height = 64;
  const dctx = dirt.getContext("2d");
  if (dctx) {
    dctx.fillStyle = "#8a6a3c";
    dctx.fillRect(0, 0, 64, 64);
  }
  return { grass, dirt };
}

export function loadTileTextures(): Promise<void> {
  if (pngReady) return Promise.resolve();
  if (loading) return loading;
  loading = Promise.all([loadOne(grassSrc), loadOne(dirtSrc)]).then(
    ([grass, dirt]) => {
      if (grass.width > 0 && dirt.width > 0) {
        cache = {
          grass: blit(grass, 1),
          dirt: blit(dirt, 0.78),
        };
        pngReady = true;
      }
    },
  );
  return loading;
}

export function getTileTextures(): TileTextures {
  if (!cache) cache = fallback();
  return cache;
}

export function tileTexturesReady(): boolean {
  getTileTextures();
  return true;
}
