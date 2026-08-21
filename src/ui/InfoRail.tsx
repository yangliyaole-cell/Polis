import { useEffect, useState, type ReactNode } from "react";
import { BUILD_COST, CLEAR_PAY_MIN_PER_WORKER } from "../game/constants";
import { estimateClearDays, maxPayPerWorker } from "../game/clearing";
import { tileTitle } from "../game/commands";
import { engine } from "../game/engine";
import { t } from "../i18n/locale";
import type { Buildable, LevelBreakdown } from "../game/types";
import { Chevron } from "./Chevron";
import { InfoHint } from "./InfoHint";
import { LanguageSwitch } from "./LanguageSwitch";
import { OverlayNumber } from "./OverlayNumber";
import { SlotName } from "./SlotName";
import { useHud } from "./useHud";
import { useLocale } from "./useLocale";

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
  const [lordOpen, setLordOpen] = useState(true);
  const [territoryOpen, setTerritoryOpen] = useState(true);
  const [tileOpen, setTileOpen] = useState(true);
  const [crew, setCrew] = useState(1);
  const [payPerWorker, setPayPerWorker] = useState(CLEAR_PAY_MIN_PER_WORKER);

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

  return (
    <aside className={railOpen ? "info-rail" : "info-rail collapsed"}>
      <button
        type="button"
        className="rail-toggle"
        onClick={() => setRailOpen((open) => !open)}
        aria-label={railOpen ? t("rail.collapse") : t("rail.expand")}
        aria-expanded={railOpen}
      >
        <Chevron direction={railOpen ? "right" : "left"} />
      </button>

      {railOpen ? (
        <div className="rail-body">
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

          <RailSection
            title={t("lord.title")}
            collapsedText={t("lord.title")}
            open={lordOpen}
            onToggle={() => setLordOpen((v) => !v)}
            isLast={false}
          >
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
          </RailSection>

          <RailSection
            title={t("territory.title")}
            collapsedText={t("territory.title")}
            open={territoryOpen}
            onToggle={() => setTerritoryOpen((v) => !v)}
            isLast={false}
          >
            <TerritoryDetails />
          </RailSection>

          <RailSection
            title={t("tile.panel")}
            collapsedText={`${t("tile.panel")} · ${tileTypeLabel}`}
            open={tileOpen}
            onToggle={() => setTileOpen((v) => !v)}
            isLast
          >
            {sel ? (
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
            )}
          </RailSection>
        </div>
      ) : null}
    </aside>
  );
}

type RailSectionProps = {
  title: string;
  collapsedText: string;
  open: boolean;
  onToggle: () => void;
  isLast?: boolean;
  children: ReactNode;
};

function RailSection({
  title,
  collapsedText,
  open,
  onToggle,
  isLast = false,
  children,
}: RailSectionProps) {
  return (
    <section className={open ? "rail-section open" : "rail-section"}>
      <div className="rail-section-head">
        <button type="button" className="rail-section-label" onClick={onToggle}>
          <strong>{open ? title : collapsedText}</strong>
        </button>
        <span className="rail-fold-hit" onClick={onToggle} role="presentation">
          <Chevron direction={open ? "up" : "down"} />
        </span>
      </div>
      {open ? <div className="rail-section-body">{children}</div> : null}
      {!isLast ? <div className="rail-section-sep" aria-hidden="true" /> : null}
    </section>
  );
}

function TerritoryDetails() {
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
        {!wild && !cleared && !manor ? <li>{t("tile.builtHint")}</li> : null}
      </ul>

      {wild && !clearing ? (
        <section className="clear-box">
          <label className="crew-row">
            <span>{t("clear.crew")}</span>
            <input
              type="range"
              min={maxCrew > 0 ? 1 : 0}
              max={Math.max(maxCrew, 1)}
              value={crew}
              disabled={maxCrew <= 0}
              onChange={(event) => onCrew(Number(event.target.value))}
            />
            <OverlayNumber
              value={crew}
              min={maxCrew > 0 ? 1 : 0}
              max={Math.max(maxCrew, 0)}
              disabled={maxCrew <= 0}
              onCommit={onCrew}
            />
          </label>
          <p className="muted">{t("clear.available", { n: maxCrew })}</p>
          <label className="crew-row">
            <span>{t("clear.pay")}</span>
            <input
              type="range"
              min={payMin}
              max={Math.max(payMin, payMax)}
              value={Math.min(payPerWorker, Math.max(payMin, payMax))}
              disabled={maxCrew <= 0 || payMax < payMin}
              onChange={(event) => onPay(Number(event.target.value))}
            />
            <OverlayNumber
              value={payPerWorker}
              min={payMin}
              max={Math.max(payMin, payMax)}
              disabled={maxCrew <= 0 || payMax < payMin}
              onCommit={onPay}
            />
          </label>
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
            {BUILDINGS.map((item) => (
              <button
                key={item.type}
                type="button"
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
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
