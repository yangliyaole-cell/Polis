import { useEffect, useRef } from "react";
import { engine } from "../game/engine";
import { inBounds } from "../game/grid";
import {
  createCamera,
  screenToWorld,
  worldToTile,
  zoomAt,
} from "./camera";
import { drawWorld } from "./draw";
import { loadTileTextures } from "./textures";

export function GameCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const camRef = useRef(createCamera());
  const hoverRef = useRef<{ x: number; y: number } | null>(null);
  const keysRef = useRef(new Set<string>());
  const dragRef = useRef({
    active: false,
    moved: false,
    lx: 0,
    ly: 0,
  });

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    let cssW = 1;
    let cssH = 1;
    let dpr = 1;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      cssW = Math.max(1, rect.width);
      cssH = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.floor(cssW * dpr);
      const ph = Math.floor(cssH * dpr);
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    void loadTileTextures();

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const keys = keysRef.current;
      const pan = (420 / camRef.current.zoom) * dt;
      if (keys.has("KeyW") || keys.has("ArrowUp")) camRef.current.y -= pan;
      if (keys.has("KeyS") || keys.has("ArrowDown")) camRef.current.y += pan;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) camRef.current.x -= pan;
      if (keys.has("KeyD") || keys.has("ArrowRight")) camRef.current.x += pan;

      engine.step(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWorld(ctx, engine.state, camRef.current, cssW, cssH, hoverRef.current);
    };
    raf = requestAnimationFrame(loop);

    const localPoint = (event: PointerEvent | WheelEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const tileFromEvent = (event: PointerEvent) => {
      const p = localPoint(event);
      const world = screenToWorld(camRef.current, p.x, p.y, cssW, cssH);
      return worldToTile(world.x, world.y);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.button !== 1 && event.button !== 2) return;
      canvas.setPointerCapture(event.pointerId);
      dragRef.current = {
        active: true,
        moved: false,
        lx: event.clientX,
        ly: event.clientY,
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      const tile = tileFromEvent(event);
      hoverRef.current = inBounds(engine.state.mapSize, tile.x, tile.y)
        ? tile
        : null;
      const drag = dragRef.current;
      if (!drag.active) return;
      const dx = event.clientX - drag.lx;
      const dy = event.clientY - drag.ly;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      camRef.current.x -= dx / camRef.current.zoom;
      camRef.current.y -= dy / camRef.current.zoom;
      drag.lx = event.clientX;
      drag.ly = event.clientY;
    };

    const onPointerUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (drag.active && !drag.moved && event.button === 0) {
        const tile = tileFromEvent(event);
        if (inBounds(engine.state.mapSize, tile.x, tile.y)) {
          engine.clickTile(tile.x, tile.y);
        }
      }
      drag.active = false;
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const p = localPoint(event);
      const factor = event.deltaY > 0 ? 0.9 : 1.11;
      zoomAt(camRef.current, p.x, p.y, cssW, cssH, factor);
    };

    const onContext = (event: Event) => event.preventDefault();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat && (event.code === "Space" || event.code === "Escape")) return;
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      keysRef.current.add(event.code);
      if (event.code === "Space") {
        event.preventDefault();
        engine.togglePause();
      }
      if (event.code === "Escape") engine.cancelMode();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.code);
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("contextmenu", onContext);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContext);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  );
}
