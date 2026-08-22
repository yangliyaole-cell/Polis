import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { BUILD_COST, CLEAR_PAY_MIN_PER_WORKER, ARMY_PAY_MIN } from "../game/constants";
import { tileTaxPreview } from "../game/economy";
import { estimateClearDays, maxPayPerWorker } from "../game/clearing";
import { tileTitle } from "../game/commands";
import { engine } from "../game/engine";
import { t } from "../i18n/locale";
import type { Buildable, LevelBreakdown } from "../game/types";
import { Chevron } from "./Chevron";
import { GameScroll } from "./GameScroll";
import { InfoHint } from "./InfoHint";
import { LanguageSwitch } from "./LanguageSwitch";
import { OverlayNumber } from "./OverlayNumber";
import { SlotName } from "./SlotName";
import { useHud } from "./useHud";
import { useLocale } from "./useLocale";

type SectionId = "lord" | "territory" | "control" | "tile";

const DEFAULT_ORDER: SectionId[] = ["lord", "territory", "control", "tile"];
const ORDER_KEY = "polis-rail-order";
const LONG_PRESS_MS = 240;
const PRESS_MOVE_CANCEL_PX = 8;

type DragState = {
  id: SectionId;
  pointerId: number;
  dropIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  grabOffsetY: number;
};

const AUTO_SCROLL_EDGE = 64;
const AUTO_SCROLL_MAX = 14;

function isSectionId(value: string): value is SectionId {
  return value === "lord" || value === "territory" || value === "control" || value === "tile";
}

function readRailOrder(): SectionId[] {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    if (!raw) return [...DEFAULT_ORDER];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_ORDER];
    const ids = parsed.filter((item): item is SectionId => typeof item === "string" && isSectionId(item));
    const missing = DEFAULT_ORDER.filter((id) => !ids.includes(id));
    return [...ids, ...missing];
  } catch {
    return [...DEFAULT_ORDER];
  }
}

function writeRailOrder(order: SectionId[]): void {
  try {
    localStorage.setItem(ORDER_KEY, JSON.stringify(order));
  } catch {
    /* ignore */
  }
}

const BUILDINGS: {
  type: Buildable;
  hint: "build.hint.house" | "build.hint.shop" | "build.hint.wall" | "build.hint.barracks";
  label: "build.house" | "build.shop" | "build.wall" | "build.barracks";
}[] = [
  { type: "house", hint: "build.hint.house", label: "build.house" },
  { type: "shop", hint: "build.hint.shop", label: "build.shop" },
  { type: "wall", hint: "build.hint.wall", label: "build.wall" },
  { type: "barracks", hint: "build.hint.barracks", label: "build.barracks" },
];

export function InfoRail() {
  useLocale();
  const snap = useHud();
  const [railOpen, setRailOpen] = useState(true);
  const [order, setOrder] = useState<SectionId[]>(readRailOrder);
  const [open, setOpen] = useState<Record<SectionId, boolean>>({
    lord: true,
    territory: true,
    control: true,
    tile: true,
  });
  const [drag, setDrag] = useState<DragState | null>(null);
  const [crew, setCrew] = useState(1);
  const [payPerWorker, setPayPerWorker] = useState(CLEAR_PAY_MIN_PER_WORKER);

  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const orderRef = useRef(order);
  const dragRef = useRef<DragState | null>(null);
  const skipClickRef = useRef(false);
  const lastPointerYRef = useRef(0);
  const scrollRafRef = useRef<number | null>(null);

  const sel = snap.selected;
  const tile = snap.selectedTile;
  const territory = snap.territory;
  const maxCrew = territory.availableCivilians;
  const payCap = maxPayPerWorker(territory.happiness);
  const affordablePayCap =
    crew > 0 ? Math.min(payCap, Math.floor(snap.money / crew)) : payCap;
  const estimateDays = estimateClearDays(
    Math.max(1, crew),
    territory.happiness,
    payPerWorker,
  );
  const totalPay = payPerWorker * Math.max(0, crew);
  const tileTypeLabel = sel ? tileTitle(tile) : t("tile.dash");

  const titles: Record<SectionId, string> = {
    lord: t("lord.title"),
    territory: t("territory.title"),
    control: t("control.title"),
    tile: t("tile.panel"),
  };
  const metas: Record<SectionId, ReactNode> = {
    lord: null,
    territory: null,
    control: null,
    tile: (
      <>
        <span className="rail-section-meta-bar" aria-hidden="true" />
        <span>{tileTypeLabel}</span>
      </>
    ),
  };

  useEffect(() => {
    orderRef.current = order;
  }, [order]);

  useEffect(() => {
    setCrew((n) => {
      if (maxCrew <= 0) return 0;
      return Math.min(maxCrew, Math.max(1, n || 1));
    });
  }, [maxCrew, sel?.x, sel?.y]);

  useEffect(() => {
    setPayPerWorker((pay) =>
      Math.min(Math.max(CLEAR_PAY_MIN_PER_WORKER, pay), Math.max(CLEAR_PAY_MIN_PER_WORKER, affordablePayCap)),
    );
  }, [affordablePayCap, sel?.x, sel?.y]);

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;

    const getViewport = () => {
      const node = bodyRef.current?.closest(".game-scroll-viewport");
      return node instanceof HTMLElement ? node : null;
    };

    const slotShift = (root: HTMLElement) => {
      const slot = root.querySelector(".rail-drop-slot");
      if (!(slot instanceof HTMLElement)) return 0;
      const styles = window.getComputedStyle(slot);
      return (
        slot.getBoundingClientRect().height +
        (Number.parseFloat(styles.marginTop) || 0) +
        (Number.parseFloat(styles.marginBottom) || 0)
      );
    };

    const measureDropIndex = (clientY: number, remaining: SectionId[], currentDrop: number) => {
      const root = bodyRef.current;
      if (!root) return remaining.length;
      const shift = slotShift(root);
      for (let i = 0; i < remaining.length; i++) {
        const el = root.querySelector(`[data-rail-section="${remaining[i]}"]`);
        if (!(el instanceof HTMLElement)) continue;
        const rect = el.getBoundingClientRect();
        const top = i >= currentDrop ? rect.top - shift : rect.top;
        if (clientY < top + rect.height / 2) return i;
      }
      return remaining.length;
    };

    const clampGhostY = (y: number, height: number) => {
      const viewport = getViewport();
      if (!viewport) {
        return Math.max(8, Math.min(window.innerHeight - height - 8, y));
      }
      const rect = viewport.getBoundingClientRect();
      return Math.max(rect.top + 4, Math.min(rect.bottom - height - 4, y));
    };

    const autoScrollSpeed = (clientY: number, ghostY: number, height: number) => {
      const viewport = getViewport();
      if (!viewport) return 0;
      const maxScroll = viewport.scrollHeight - viewport.clientHeight;
      if (maxScroll <= 1) return 0;
      const rect = viewport.getBoundingClientRect();
      const ghostBottom = ghostY + height;
      const topDist = Math.min(clientY - rect.top, ghostY - rect.top);
      const bottomDist = Math.min(rect.bottom - clientY, rect.bottom - ghostBottom);
      if (topDist < AUTO_SCROLL_EDGE && viewport.scrollTop > 0) {
        const t = Math.min(1, (AUTO_SCROLL_EDGE - topDist) / AUTO_SCROLL_EDGE);
        return -Math.max(1, Math.round(t * t * AUTO_SCROLL_MAX));
      }
      if (bottomDist < AUTO_SCROLL_EDGE && viewport.scrollTop < maxScroll) {
        const t = Math.min(1, (AUTO_SCROLL_EDGE - bottomDist) / AUTO_SCROLL_EDGE);
        return Math.max(1, Math.round(t * t * AUTO_SCROLL_MAX));
      }
      return 0;
    };

    const applyPointer = (clientY: number) => {
      const current = dragRef.current;
      if (!current) return;
      lastPointerYRef.current = clientY;
      const remaining = orderRef.current.filter((id) => id !== current.id);
      const y = clampGhostY(clientY - current.grabOffsetY, current.height);
      const next: DragState = {
        ...current,
        dropIndex: measureDropIndex(clientY, remaining, current.dropIndex),
        y,
      };
      dragRef.current = next;
      if (next.dropIndex !== current.dropIndex || Math.abs(next.y - current.y) >= 0.5) {
        setDrag(next);
      }
    };

    const stopScrollLoop = () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };

    const scrollTick = () => {
      scrollRafRef.current = null;
      const current = dragRef.current;
      const viewport = getViewport();
      if (!current || !viewport) return;
      const y = clampGhostY(lastPointerYRef.current - current.grabOffsetY, current.height);
      const speed = autoScrollSpeed(lastPointerYRef.current, y, current.height);
      if (speed === 0) return;
      const maxScroll = viewport.scrollHeight - viewport.clientHeight;
      const nextTop = Math.max(0, Math.min(maxScroll, viewport.scrollTop + speed));
      if (nextTop !== viewport.scrollTop) viewport.scrollTop = nextTop;
      applyPointer(lastPointerYRef.current);
      scrollRafRef.current = window.requestAnimationFrame(scrollTick);
    };

    const onMove = (event: globalThis.PointerEvent) => {
      const current = dragRef.current;
      if (!current || event.pointerId !== current.pointerId) return;
      event.preventDefault();
      applyPointer(event.clientY);
      if (scrollRafRef.current === null) {
        scrollRafRef.current = window.requestAnimationFrame(scrollTick);
      }
    };

    const onUp = (event: globalThis.PointerEvent) => {
      const current = dragRef.current;
      if (!current || event.pointerId !== current.pointerId) return;
      stopScrollLoop();
      const remaining = orderRef.current.filter((id) => id !== current.id);
      const nextOrder = [
        ...remaining.slice(0, current.dropIndex),
        current.id,
        ...remaining.slice(current.dropIndex),
      ];
      setOrder(nextOrder);
      writeRailOrder(nextOrder);
      try {
        if (panelRef.current?.hasPointerCapture(current.pointerId)) {
          panelRef.current.releasePointerCapture(current.pointerId);
        }
      } catch {
        /* ignore */
      }
      dragRef.current = null;
      setDrag(null);
      window.setTimeout(() => {
        skipClickRef.current = false;
      }, 80);
    };

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    scrollRafRef.current = window.requestAnimationFrame(scrollTick);
    return () => {
      stopScrollLoop();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragging]);

  const beginDrag = (id: SectionId, clientY: number, rect: DOMRect, pointerId: number) => {
    skipClickRef.current = true;
    lastPointerYRef.current = clientY;
    const fromIndex = orderRef.current.indexOf(id);
    const next: DragState = {
      id,
      pointerId,
      dropIndex: fromIndex < 0 ? orderRef.current.length - 1 : fromIndex,
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: Math.max(rect.height, 44),
      grabOffsetY: clientY - rect.top,
    };
    dragRef.current = next;
    setDrag(next);
    try {
      panelRef.current?.setPointerCapture(pointerId);
    } catch {
      /* ignore */
    }
  };

  const toggleSection = (id: SectionId) => {
    if (skipClickRef.current) {
      skipClickRef.current = false;
      return;
    }
    setOpen((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const remaining = drag ? order.filter((id) => id !== drag.id) : order;
  const dropHint = drag
    ? drag.dropIndex <= 0
      ? t("rail.dropTop")
      : t("rail.dropBelow", { name: titles[remaining[drag.dropIndex - 1]] })
    : "";

  const renderSection = (id: SectionId, isLast: boolean) => {
    const children =
      id === "lord" ? (
        <div className="lord-panel">
          <div className="lord-row">
            <span className="muted">{t("lord.label")}</span>
            <SlotName
              name={snap.lordName}
              placeholder="Someone"
              editable
              onCommit={(name) => engine.setLordName(name)}
            />
          </div>
          <ul className="territory-list">
            <li>
              <span>{t("lord.prestige")}</span>
              <span className="territory-value">{snap.lordPrestige}</span>
            </li>
            <li>
              <span>{t("lord.age")}</span>
              <span className="territory-value">
                {snap.lordAge}/{snap.lordMaxAge}
              </span>
            </li>
          </ul>
        </div>
      ) : id === "territory" ? (
        <TerritoryDetails />
      ) : id === "control" ? (
        <ControlDetails />
      ) : sel ? (
        <TileDetails
          crew={crew}
          maxCrew={maxCrew}
          payPerWorker={payPerWorker}
          payMin={CLEAR_PAY_MIN_PER_WORKER}
          payMax={Math.max(CLEAR_PAY_MIN_PER_WORKER, affordablePayCap)}
          totalPay={totalPay}
          canAfford={snap.money >= totalPay}
          estimateDays={estimateDays}
          onCrew={setCrew}
          onPay={setPayPerWorker}
        />
      ) : (
        <p className="muted">{t("tile.pick")}</p>
      );

    return (
      <RailSection
        key={id}
        id={id}
        title={titles[id]}
        meta={metas[id]}
        open={open[id]}
        onToggle={() => toggleSection(id)}
        onDragStart={beginDrag}
        isLast={isLast}
      >
        {children}
      </RailSection>
    );
  };

  const sectionNodes: ReactNode[] = [];
  for (let i = 0; i <= remaining.length; i++) {
    if (drag && drag.dropIndex === i) {
      if (i === remaining.length && remaining.length > 0) {
        sectionNodes.push(
          <div key="drop-sep-before" className="rail-section-sep" aria-hidden="true" />,
        );
      }
      sectionNodes.push(
        <div key="drop-slot" className="rail-drop-slot" style={{ minHeight: drag.height }}>
          <span>{dropHint}</span>
        </div>,
      );
      if (i < remaining.length) {
        sectionNodes.push(
          <div key="drop-sep-after" className="rail-section-sep" aria-hidden="true" />,
        );
      }
    }
    if (i < remaining.length) {
      sectionNodes.push(renderSection(remaining[i], i === remaining.length - 1));
    }
  }

  const railClass = [
    "info-rail",
    railOpen ? "" : "collapsed",
    drag ? "reordering" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <aside className={railClass}>
      <button
        type="button"
        className="rail-toggle"
        onClick={() => setRailOpen((value) => !value)}
        aria-label={railOpen ? t("rail.collapse") : t("rail.expand")}
        aria-expanded={railOpen}
      >
        <Chevron direction={railOpen ? "right" : "left"} />
      </button>

      <div className="rail-panel" ref={panelRef} inert={!railOpen} aria-hidden={!railOpen}>
        <div className="rail-panel-inner">
          <GameScroll ariaLabel={t("rail.scroll")}>
            <div className="rail-body" ref={bodyRef}>
              <header className="rail-city">
                <SlotName
                  name={snap.cityName}
                  placeholder={t("city.placeholder")}
                  editable
                  onCommit={(name) => engine.setCityName(name)}
                />
                <LanguageSwitch />
              </header>
              <div className="rail-section-sep" aria-hidden="true" />
              {sectionNodes}
            </div>
          </GameScroll>
        </div>
      </div>

      {drag ? (
        <div
          className="rail-drag-ghost"
          style={{
            left: drag.x,
            top: drag.y,
            width: drag.width,
            height: drag.height,
          }}
        >
          <strong>{titles[drag.id]}</strong>
          {metas[drag.id] ? <span className="rail-section-meta">{metas[drag.id]}</span> : null}
        </div>
      ) : null}
    </aside>
  );
}

type RailSectionProps = {
  id: SectionId;
  title: string;
  meta?: ReactNode;
  open: boolean;
  onToggle: () => void;
  onDragStart: (id: SectionId, clientY: number, rect: DOMRect, pointerId: number) => void;
  isLast?: boolean;
  children: ReactNode;
};

function RailSection({
  id,
  title,
  meta,
  open,
  onToggle,
  onDragStart,
  isLast = false,
  children,
}: RailSectionProps) {
  const [allowOverflow, setAllowOverflow] = useState(open);
  if (!open && allowOverflow) setAllowOverflow(false);

  const headRef = useRef<HTMLDivElement>(null);
  const pressTimer = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });
  const pointerRef = useRef({ x: 0, y: 0, id: -1 });

  const clearPress = () => {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  useEffect(() => {
    if (!open) return;
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 300;
    const id = window.setTimeout(() => setAllowOverflow(true), delay);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => () => clearPress(), []);

  const onHeadPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest(".rail-fold-hit")) return;
    originRef.current = { x: event.clientX, y: event.clientY };
    pointerRef.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    clearPress();
    pressTimer.current = window.setTimeout(() => {
      pressTimer.current = null;
      const head = headRef.current;
      if (!head) return;
      onDragStart(id, pointerRef.current.y, head.getBoundingClientRect(), pointerRef.current.id);
    }, LONG_PRESS_MS);
  };

  const onHeadPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerRef.current.id) return;
    pointerRef.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    if (pressTimer.current === null) return;
    const dx = event.clientX - originRef.current.x;
    const dy = event.clientY - originRef.current.y;
    if (dx * dx + dy * dy > PRESS_MOVE_CANCEL_PX * PRESS_MOVE_CANCEL_PX) clearPress();
  };

  const onHeadPointerEnd = () => clearPress();

  return (
    <section className={open ? "rail-section open" : "rail-section"} data-rail-section={id}>
      <div
        className="rail-section-head"
        ref={headRef}
        title={t("rail.dragHint")}
        onPointerDown={onHeadPointerDown}
        onPointerMove={onHeadPointerMove}
        onPointerUp={onHeadPointerEnd}
        onPointerCancel={onHeadPointerEnd}
        onContextMenu={(event) => event.preventDefault()}
      >
        <button
          type="button"
          className="rail-section-label"
          onClick={onToggle}
          aria-expanded={open}
        >
          <strong>{title}</strong>
          {meta ? <span className="rail-section-meta">{meta}</span> : null}
        </button>
        <span className="rail-fold-hit" onClick={onToggle} role="presentation">
          <Chevron direction={open ? "up" : "down"} />
        </span>
      </div>
      <div className="rail-section-collapse" aria-hidden={!open} inert={!open}>
        <div className={allowOverflow ? "rail-section-clip reveal" : "rail-section-clip"}>
          <div className="rail-section-body">{children}</div>
        </div>
      </div>
      {!isLast ? <div className="rail-section-sep" aria-hidden="true" /> : null}
    </section>
  );
}

function RailSubSection({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const [allowOverflow, setAllowOverflow] = useState(open);
  if (!open && allowOverflow) setAllowOverflow(false);

  useEffect(() => {
    if (!open) return;
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 300;
    const id = window.setTimeout(() => setAllowOverflow(true), delay);
    return () => window.clearTimeout(id);
  }, [open]);

  return (
    <div className={open ? "rail-sub open" : "rail-sub"}>
      <button
        type="button"
        className="rail-sub-head"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span className="rail-sub-bar" aria-hidden="true" />
        <span className="rail-sub-title">{title}</span>
        <span className="rail-sub-fold">
          <Chevron direction={open ? "up" : "down"} />
        </span>
      </button>
      <div className="rail-section-collapse" aria-hidden={!open} inert={!open}>
        <div className={allowOverflow ? "rail-section-clip reveal" : "rail-section-clip"}>
          <div className="rail-sub-body">{children}</div>
        </div>
      </div>
    </div>
  );
}

function ControlDetails() {
  useLocale();
  const snap = useHud();
  const eco = snap.economy;
  const [openIncome, setOpenIncome] = useState(false);
  const [openExpense, setOpenExpense] = useState(false);
  const armyMax = Math.max(ARMY_PAY_MIN, eco.armyPayCap);
  const armyPay = Math.min(eco.armyPay, armyMax);

  return (
    <div className="rail-subs">
      <RailSubSection
        title={t("control.income")}
        open={openIncome}
        onToggle={() => setOpenIncome((value) => !value)}
      >
        <div className="crew-row">
          <span>{t("control.houseTax")}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={eco.houseTax}
            aria-label={t("control.houseTax")}
            onChange={(event) => engine.setHouseTax(Number(event.target.value))}
          />
          <OverlayNumber
            value={eco.houseTax}
            min={0}
            max={100}
            suffix="%"
            onCommit={(value) => engine.setHouseTax(value)}
          />
        </div>
        <p className="muted">{t("control.taxEstimate", { n: eco.taxIncomeEstimate })}</p>
        <div className="crew-row">
          <span>{t("control.shopTax")}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={eco.shopTax}
            aria-label={t("control.shopTax")}
            onChange={(event) => engine.setShopTax(Number(event.target.value))}
          />
          <OverlayNumber
            value={eco.shopTax}
            min={0}
            max={100}
            suffix="%"
            onCommit={(value) => engine.setShopTax(value)}
          />
        </div>
        {!eco.hasShops ? <p className="muted">{t("control.shopTaxIdle")}</p> : null}
      </RailSubSection>
      <RailSubSection
        title={t("control.expense")}
        open={openExpense}
        onToggle={() => setOpenExpense((value) => !value)}
      >
        <div className="crew-row">
          <span>{t("control.armyPay")}</span>
          <input
            type="range"
            min={ARMY_PAY_MIN}
            max={armyMax}
            value={armyPay}
            aria-label={t("control.armyPay")}
            onChange={(event) => engine.setArmyPay(Number(event.target.value))}
          />
          <OverlayNumber
            value={armyPay}
            min={ARMY_PAY_MIN}
            max={armyMax}
            onCommit={(value) => engine.setArmyPay(value)}
          />
        </div>
        <p className="muted">{t("control.armyEach", { n: eco.armyPayEach })}</p>
        <p className="muted">{t("control.armyTotal", { n: eco.armyPayTotal, soldiers: eco.soldiers })}</p>
      </RailSubSection>
    </div>
  );
}

function TerritoryDetails() {
  useLocale();
  const snap = useHud();
  const cityName = snap.cityName.trim() || t("city.placeholder");
  const [openOverview, setOpenOverview] = useState(false);
  const [openCity, setOpenCity] = useState(false);

  return (
    <div className="rail-subs">
      <RailSubSection
        title={t("territory.title")}
        open={openOverview}
        onToggle={() => setOpenOverview((value) => !value)}
      >
        <TerritoryStatList />
      </RailSubSection>
      <RailSubSection
        title={cityName}
        open={openCity}
        onToggle={() => setOpenCity((value) => !value)}
      >
        <TerritoryStatList />
      </RailSubSection>
    </div>
  );
}

function TerritoryStatList() {
  useLocale();
  const snap = useHud();
  const tory = snap.territory;
  const rows: {
    label: string;
    value: number;
    hint?: { label: string; lines: string[] };
  }[] = [
    { label: t("territory.civilians"), value: tory.totalCivilians },
    { label: t("territory.available"), value: tory.availableCivilians },
    { label: t("territory.busy"), value: tory.busyCivilians },
    { label: t("territory.military"), value: tory.military },
    { label: t("territory.money"), value: tory.money },
    { label: t("territory.happiness"), value: tory.happiness },
    {
      label: t("territory.house"),
      value: tory.blocks.house.total,
      hint: blockHint("territory.houseHint", tory.blocks.house),
    },
    {
      label: t("territory.shop"),
      value: tory.blocks.shop.total,
      hint: blockHint("territory.shopHint", tory.blocks.shop),
    },
    {
      label: t("territory.wall"),
      value: tory.blocks.wall.total,
      hint: blockHint("territory.wallHint", tory.blocks.wall),
    },
    {
      label: t("territory.barracks"),
      value: tory.blocks.barracks.total,
      hint: blockHint("territory.barracksHint", tory.blocks.barracks),
    },
  ];

  return (
    <ul className="territory-list">
      {rows.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span>
          <span className="territory-value">
            {row.value}
            {row.hint ? <InfoHint label={row.hint.label} lines={row.hint.lines} /> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

function blockHint(
  labelKey:
    | "territory.houseHint"
    | "territory.shopHint"
    | "territory.wallHint"
    | "territory.barracksHint",
  breakdown: LevelBreakdown,
) {
  const levels = Object.keys(breakdown.byLevel)
    .map(Number)
    .sort((a, b) => a - b);
  const lines =
    levels.length === 0
      ? [t("territory.noBlocks")]
      : levels.map((level) => t("territory.levelLine", { level, n: breakdown.byLevel[level] }));
  return { label: t(labelKey), lines };
}

type TileDetailsProps = {
  crew: number;
  maxCrew: number;
  payPerWorker: number;
  payMin: number;
  payMax: number;
  totalPay: number;
  canAfford: boolean;
  estimateDays: number;
  onCrew: (n: number) => void;
  onPay: (n: number) => void;
};

function TileDetails({
  crew,
  maxCrew,
  payPerWorker,
  payMin,
  payMax,
  totalPay,
  canAfford,
  estimateDays,
  onCrew,
  onPay,
}: TileDetailsProps) {
  const snap = useHud();
  const sel = snap.selected;
  const tile = snap.selectedTile;
  if (!sel) return null;

  const wild = tile.type === "empty";
  const manor = tile.type === "hq";
  const cleared = tile.type === "cleared";
  const clearing = snap.clearingOnSelected;
  const houseEco = tile.type === "house" ? tileTaxPreview(tile, snap.economy.houseTax) : null;

  return (
    <div className="tile-details">
      {manor ? (
        <div className="lord-row">
          <span className="muted">{t("lord.label")}</span>
          <strong className="lord-readonly">{snap.lordName}</strong>
        </div>
      ) : null}

      <ul className="facts">
        <li>
          {t("tile.kind")}: {tileTitle(tile)}
        </li>
        <li>
          {t("tile.coord")}: ({sel.x}, {sel.y})
        </li>
        {houseEco ? (
          <>
            <li>
              {t("tile.people")}: {houseEco.heads}/{houseEco.cap}
            </li>
            <li>
              {t("tile.incomeEach")}: {houseEco.per}
            </li>
            <li>
              {t("tile.incomeGross")}: {houseEco.gross}
            </li>
            <li>
              {t("tile.incomeTax")}: {houseEco.tax}
            </li>
          </>
        ) : null}
        {clearing ? (
          <li>
            {t("tile.clearingProgress", {
              done: Math.floor(clearing.elapsed),
              total: Math.max(1, Math.floor(clearing.totalDays)),
              workers: clearing.workers,
            })}
          </li>
        ) : null}
        {wild && !clearing ? <li>{t("tile.wildHint")}</li> : null}
        {cleared ? <li>{t("tile.clearedHint")}</li> : null}
        {manor ? <li>{t("tile.manorHint")}</li> : null}
        {!wild && !cleared && !manor && !houseEco ? <li>{t("tile.builtHint")}</li> : null}
      </ul>

      {wild && !clearing ? (
        <section className="clear-box">
          <div className="crew-row">
            <span>{t("clear.crew")}</span>
            <input
              type="range"
              min={maxCrew > 0 ? 1 : 0}
              max={Math.max(maxCrew, 1)}
              value={crew}
              disabled={maxCrew <= 0}
              aria-label={t("clear.crew")}
              onChange={(event) => onCrew(Number(event.target.value))}
            />
            <OverlayNumber
              value={crew}
              min={maxCrew > 0 ? 1 : 0}
              max={Math.max(maxCrew, 0)}
              disabled={maxCrew <= 0}
              onCommit={onCrew}
            />
          </div>
          <p className="muted">{t("clear.available", { n: maxCrew })}</p>
          <div className="crew-row">
            <span>{t("clear.pay")}</span>
            <input
              type="range"
              min={payMin}
              max={Math.max(payMin, payMax)}
              value={Math.min(payPerWorker, Math.max(payMin, payMax))}
              disabled={maxCrew <= 0 || payMax < payMin}
              aria-label={t("clear.pay")}
              onChange={(event) => onPay(Number(event.target.value))}
            />
            <OverlayNumber
              value={payPerWorker}
              min={payMin}
              max={Math.max(payMin, payMax)}
              disabled={maxCrew <= 0 || payMax < payMin}
              onCommit={onPay}
            />
          </div>
          <p className="muted">{t("clear.payTotal", { n: totalPay })}</p>
          <p className="muted">
            {t("clear.estimate", {
              days: estimateDays,
              min: CLEAR_PAY_MIN_PER_WORKER,
            })}
          </p>
          <button
            type="button"
            className="primary"
            disabled={!snap.canClear || maxCrew <= 0 || crew <= 0 || !canAfford}
            onClick={() => engine.clearLand(crew, payPerWorker)}
          >
            {t("clear.go")}
          </button>
          {!snap.canClear ? (
            <p className="muted">{t("clear.needNeighbor")}</p>
          ) : null}
          {snap.canClear && !canAfford && crew > 0 ? (
            <p className="muted">{t("clear.needMoney", { cost: totalPay })}</p>
          ) : null}
        </section>
      ) : null}

      {snap.canBuild ? (
        <section>
          <h3>{t("tile.build")}</h3>
          <div className="build-grid">
            {BUILDINGS.map((item) => {
              const settleOnly = item.type === "house" || item.type === "shop";
              const locked = settleOnly && !snap.canSettle;
              return (
                <button
                  key={item.type}
                  type="button"
                  disabled={locked}
                  onClick={() => engine.build(item.type)}
                >
                  {t(item.label)}
                  <small>
                    {t("build.cost", {
                      cost: BUILD_COST[item.type],
                      hint: t(item.hint),
                    })}
                  </small>
                </button>
              );
            })}
          </div>
          {!snap.canSettle ? (
            <p className="muted">{t("err.needSettlement")}</p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
