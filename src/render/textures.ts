import dirtSrc from "../assets/tiles/dirt-tile.png";
import grassSrc from "../assets/tiles/grass-tile.png";
import stoneSrc from "../assets/tiles/stone-brick.png";
import { buildDirt, buildGrass, buildStone } from "./textureVariants";

type TileTextures = {
  grass: HTMLCanvasElement;
  dirt: HTMLCanvasElement;
  stone: HTMLCanvasElement;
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

function blit(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, img.naturalWidth || img.width);
  c.height = Math.max(1, img.naturalHeight || img.height);
  const ctx = c.getContext("2d");
  if (ctx && img.width > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0);
  }
  return c;
}

function procedural(): TileTextures {
  return {
    grass: buildGrass("meadow"),
    dirt: buildDirt("loam"),
    stone: buildStone("plaza-fine"),
  };
}

export function loadTileTextures(): Promise<void> {
  if (pngReady) return Promise.resolve();
  if (loading) return loading;
  loading = Promise.all([
    loadOne(grassSrc),
    loadOne(dirtSrc),
    loadOne(stoneSrc),
  ]).then(([grass, dirt, stone]) => {
    if (grass.width > 0 && dirt.width > 0 && stone.width > 0) {
      cache = {
        grass: blit(grass),
        dirt: blit(dirt),
        stone: blit(stone),
      };
      pngReady = true;
    }
  });
  return loading;
}

export function getTileTextures(): TileTextures {
  if (!cache) cache = procedural();
  return cache;
}

export function tileTexturesReady(): boolean {
  getTileTextures();
  return true;
}

export function resetTileTextures(): void {
  cache = pngReady ? cache : null;
}
