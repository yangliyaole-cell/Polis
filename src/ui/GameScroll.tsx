import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type WheelEvent,
} from "react";

const MIN_THUMB = 28;

type GameScrollProps = {
  className?: string;
  children: ReactNode;
  ariaLabel?: string;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function GameScroll({ className, children, ariaLabel }: GameScrollProps) {
  const viewportId = useId();
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startTop: number } | null>(
    null,
  );
  const [thumb, setThumb] = useState({
    needed: false,
    top: 0,
    height: MIN_THUMB,
    valueNow: 0,
  });
  const [dragging, setDragging] = useState(false);

  const measure = useCallback(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const viewH = viewport.clientHeight;
    const scrollH = viewport.scrollHeight;
    const trackH = track.clientHeight;
    const maxScroll = scrollH - viewH;
    const needed = maxScroll > 1 && trackH > 8;

    if (!needed) {
      setThumb((prev) =>
        prev.needed ? { needed: false, top: 0, height: MIN_THUMB, valueNow: 0 } : prev,
      );
      return;
    }

    const height = Math.max(MIN_THUMB, (viewH / scrollH) * trackH);
    const maxTop = Math.max(0, trackH - height);
    const top = maxScroll > 0 ? (viewport.scrollTop / maxScroll) * maxTop : 0;
    const valueNow = maxScroll > 0 ? Math.round((viewport.scrollTop / maxScroll) * 100) : 0;
    setThumb((prev) => {
      if (
        prev.needed &&
        prev.valueNow === valueNow &&
        Math.abs(prev.top - top) < 0.4 &&
        Math.abs(prev.height - height) < 0.4
      ) {
        return prev;
      }
      return { needed: true, top, height, valueNow };
    });
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    const track = trackRef.current;
    if (!viewport) return;

    const ro = new ResizeObserver(measure);
    ro.observe(viewport);
    if (content) ro.observe(content);
    if (track) ro.observe(track);
    viewport.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      ro.disconnect();
      viewport.removeEventListener("scroll", measure);
    };
  }, [measure]);

  const scrollByPointer = (clientY: number) => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;
    const trackH = track.clientHeight;
    const viewH = viewport.clientHeight;
    const scrollH = viewport.scrollHeight;
    const maxScroll = scrollH - viewH;
    if (maxScroll <= 0 || trackH <= 0) return;
    const thumbH = Math.max(MIN_THUMB, (viewH / scrollH) * trackH);
    const maxTop = Math.max(0, trackH - thumbH);
    const y = clientY - track.getBoundingClientRect().top;
    const top = clamp(y - thumbH / 2, 0, maxTop);
    viewport.scrollTop = maxTop > 0 ? (top / maxTop) * maxScroll : 0;
  };

  const onTrackPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !thumb.needed) return;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const onThumb = (event.target as HTMLElement).closest(".game-scroll-thumb");
    if (!onThumb) scrollByPointer(event.clientY);

    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startTop: viewport.scrollTop,
    };
    track.setPointerCapture(event.pointerId);
    setDragging(true);
    event.preventDefault();
  };

  const onTrackPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const trackH = track.clientHeight;
    const viewH = viewport.clientHeight;
    const scrollH = viewport.scrollHeight;
    const maxScroll = scrollH - viewH;
    const thumbH = Math.max(MIN_THUMB, (viewH / scrollH) * trackH);
    const maxTop = Math.max(0, trackH - thumbH);
    if (maxTop <= 0 || maxScroll <= 0) return;
    viewport.scrollTop = drag.startTop + ((event.clientY - drag.startY) / maxTop) * maxScroll;
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  };

  const onGutterWheel = (event: WheelEvent<HTMLDivElement>) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    if (viewport.contains(event.target as Node)) return;
    viewport.scrollTop += event.deltaY;
  };

  const onThumbKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const page = Math.max(48, viewport.clientHeight * 0.85);
    const maxScroll = viewport.scrollHeight - viewport.clientHeight;
    if (event.key === "ArrowUp") viewport.scrollTop -= 40;
    else if (event.key === "ArrowDown") viewport.scrollTop += 40;
    else if (event.key === "PageUp") viewport.scrollTop -= page;
    else if (event.key === "PageDown") viewport.scrollTop += page;
    else if (event.key === "Home") viewport.scrollTop = 0;
    else if (event.key === "End") viewport.scrollTop = maxScroll;
    else return;
    event.preventDefault();
  };

  const rootClass = [
    "game-scroll",
    thumb.needed ? "has-overflow" : "",
    dragging ? "is-dragging" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rootClass} onWheel={onGutterWheel}>
      <div className="game-scroll-viewport" id={viewportId} ref={viewportRef}>
        <div className="game-scroll-content" ref={contentRef}>
          {children}
        </div>
      </div>
      <div className="game-scroll-gutter" aria-hidden={!thumb.needed}>
        <div
          className="game-scroll-track"
          ref={trackRef}
          onPointerDown={onTrackPointerDown}
          onPointerMove={onTrackPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <div className="game-scroll-groove" />
          <div
            className="game-scroll-thumb"
            role="scrollbar"
            aria-controls={viewportId}
            aria-label={ariaLabel}
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={thumb.valueNow}
            tabIndex={thumb.needed ? 0 : -1}
            style={{ height: thumb.height, transform: `translate(-50%, ${thumb.top}px)` }}
            onKeyDown={onThumbKeyDown}
          />
        </div>
      </div>
    </div>
  );
}
