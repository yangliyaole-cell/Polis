import { useEffect, useState } from "react";
import { BUILD_COST } from "../game/constants";
import { tileTitle } from "../game/commands";
import { engine } from "../game/engine";
import { t } from "../i18n/locale";
import type { Buildable } from "../game/types";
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
  const [tileOpen, setTileOpen] = useState(true);
  const [crew, setCrew] = useState(1);
  const sel = snap.selected;
  const tile = snap.selectedTile;
  const maxCrew = Math.max(0, Math.floor(snap.civilians));

  useEffect(() => {
    setCrew((n) => {
      if (maxCrew <= 0) return 0;
      return Math.min(maxCrew, Math.max(1, n || 1));
    });
  }, [maxCrew, sel?.x, sel?.y]);

  const summary = !sel
    ? t("tile.pick")
    : tile.type === "hq"
      ? `${t("type.hq")} · ${snap.lordName}`
      : `${tileTitle(tile)} · (${sel.x}, ${sel.y})`;

  return (
    <aside className={railOpen ? "info-rail" : "info-rail collapsed"}>
      <button
        type="button"
        className="rail-toggle"
        onClick={() => setRailOpen((open) => !open)}
        aria-label={railOpen ? t("rail.collapse") : t("rail.expand")}
        aria-expanded={railOpen}
      >
        <span className={railOpen ? "tri-right" : "tri-left"} />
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
            <p className="rail-meta">
              {t("hud.day", { n: snap.days })} · {t("hud.civilians", { n: maxCrew })}
            </p>
            <LanguageSwitch />
          </header>

          <section className={tileOpen ? "tile-card" : "tile-card collapsed"}>
            <div className="tile-card-head">
              <p className="tile-summary">{summary}</p>
              <button
                type="button"
                className="tile-fold"
                onClick={() => setTileOpen((open) => !open)}
                aria-label={tileOpen ? t("tile.collapse") : t("tile.expand")}
                aria-expanded={tileOpen}
              >
                <span className={tileOpen ? "tri-down" : "tri-right"} />
              </button>
            </div>

            {tileOpen ? (
              sel ? (
                <TileDetails
                  crew={crew}
                  maxCrew={maxCrew}
                  onCrew={setCrew}
                />
              ) : (
                <p className="muted">{t("tile.pick")}</p>
              )
            ) : null}
          </section>
        </div>
      ) : null}
    </aside>
  );
}

type TileDetailsProps = {
  crew: number;
  maxCrew: number;
  onCrew: (n: number) => void;
};

function TileDetails({ crew, maxCrew, onCrew }: TileDetailsProps) {
  const snap = useHud();
  const sel = snap.selected;
  const tile = snap.selectedTile;
  if (!sel) return null;

  const wild = tile.type === "empty";
  const manor = tile.type === "hq";
  const cleared = tile.type === "cleared";

  return (
    <div className="tile-details">
      {manor ? (
        <div className="lord-row">
          <span className="muted">{t("lord.label")}</span>
          <SlotName
            name={snap.lordName}
            placeholder="Someone"
            editable
            onCommit={(name) => engine.setLordName(name)}
          />
        </div>
      ) : null}

      <ul className="facts">
        <li>
          {t("tile.kind")}: {tileTitle(tile)}
        </li>
        <li>
          {t("tile.coord")}: ({sel.x}, {sel.y})
        </li>
        {wild ? <li>{t("tile.wildHint")}</li> : null}
        {cleared ? <li>{t("tile.clearedHint")}</li> : null}
        {manor ? <li>{t("tile.manorHint")}</li> : null}
        {!wild && !cleared && !manor ? (
          <li>{t("tile.builtHint")}</li>
        ) : null}
      </ul>

      {wild ? (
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
          <button
            type="button"
            className="primary"
            disabled={!snap.canClear || maxCrew <= 0 || crew <= 0}
            onClick={() => engine.clearLand(crew)}
          >
            {t("clear.go")}
          </button>
          {!snap.canClear ? (
            <p className="muted">{t("clear.needNeighbor")}</p>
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
