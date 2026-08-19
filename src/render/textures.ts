import dirtUrl from "../assets/tiles/dirt-tile.png";
import grassUrl from "../assets/tiles/grass-tile.png";
import stoneUrl from "../assets/tiles/stone-brick.png";

const TEX_SIZE = 96;

type TileTextures = {
  grass: HTMLCanvasElement;
  dirt: HTMLCanvasElement;
  stone: HTMLCanvasElement;
};

let cache: TileTextures | null = null;
let loaded = 0;

function makeSheet(src: string): HTMLCanvasElement {
  const sheet = document.createElement("canvas");
  sheet.width = TEX_SIZE;
  sheet.height = TEX_SIZE;
  const img = new Image();
  img.src = src;
  img.onload = () => {
    const ctx = sheet.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0, TEX_SIZE, TEX_SIZE);
    loaded += 1;
  };
  return sheet;
}

export function getTileTextures(): TileTextures {
  if (!cache) {
    cache = {
      grass: makeSheet(grassUrl),
      dirt: makeSheet(dirtUrl),
      stone: makeSheet(stoneUrl),
    };
  }
  return cache;
}

export function tileTexturesReady(): boolean {
  getTileTextures();
  return loaded >= 3;
}
