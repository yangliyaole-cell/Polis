import { useState } from "react";
import { BUILD_COST, OWNER_LABEL } from "../game/constants";
import { incomePreview, tileTitle, upgradeCost } from "../game/commands";
import { engine } from "../game/engine";
import { maxGarrison } from "../game/grid";
import type { Buildable } from "../game/types";
import { formatMoney, useHud } from "./useHud";

const BUILDINGS: { type: Buildable; hint: string }[] = [
  { type: "house", hint: "稳定税收" },
  { type: "shop", hint: "高额金钱" },
  { type: "wall", hint: "减速并加强驻防" },
  { type: "barracks", hint: "训练预备兵" },
];

export function TilePanel() {
  const snap = useHud();
  const [amount, setAmount] = useState(8);
  const sel = snap.selected;
  const tile = snap.selectedTile;

  if (!sel) {
    return (
      <aside className="panel">
        <h2>地块</h2>
        <p className="muted">在地图上点选一个格子。</p>
        <Help />
      </aside>
    );
  }

  const owned = tile.owner === "player" && tile.type !== "empty";
  const cap = maxGarrison(tile);

  return (
    <aside className="panel">
      <h2>地块</h2>
      <p className="coord">
        ({sel.x}, {sel.y}) · {tileTitle(tile)}
      </p>
      <ul className="facts">
        <li>归属：{OWNER_LABEL[tile.owner]}</li>
        <li>等级：{tile.type === "empty" ? "—" : tile.level}</li>
        <li>
          驻军：{tile.type === "empty" ? "—" : `${Math.floor(tile.garrison)} / ${cap}`}
        </li>
        <li>产出：{incomePreview(tile)}</li>
        {snap.armyOnSelected ? (
          <li>
            军队：{snap.armyOnSelected.owner === "player" ? "我方" : "敌军"}{" "}
            {Math.floor(snap.armyOnSelected.troops)} 人
          </li>
        ) : null}
      </ul>

      {snap.canBuild ? (
        <section>
          <h3>建造</h3>
          <div className="build-grid">
            {BUILDINGS.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => engine.build(item.type)}
              >
                {label(item.type)}
                <small>
                  {BUILD_COST[item.type]} 金 · {item.hint}
                </small>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {owned ? (
        <section>
          <h3>经营</h3>
          <button type="button" onClick={() => engine.upgrade()}>
            升级（{formatMoney(upgradeCost(tile))} 金）
          </button>
          <div className="row">
            <label>
              兵力
              <input
                type="number"
                min={1}
                max={200}
                value={amount}
                onChange={(event) => setAmount(Number(event.target.value))}
              />
            </label>
            <button type="button" onClick={() => engine.garrison(amount)}>
              驻军
            </button>
            <button type="button" onClick={() => engine.withdraw(amount)}>
              撤回
            </button>
          </div>
          <button type="button" onClick={() => engine.formArmy(amount)}>
            出兵并设定目的地
          </button>
        </section>
      ) : null}

      {snap.armyOnSelected?.owner === "player" ? (
        <button
          type="button"
          onClick={() => engine.beginMoveArmy(snap.armyOnSelected!.id)}
        >
          调动这支军队
        </button>
      ) : null}

      <Help />
    </aside>
  );
}

function label(type: Buildable): string {
  switch (type) {
    case "house":
      return "居民区";
    case "shop":
      return "商业区";
    case "wall":
      return "城墙";
    case "barracks":
      return "军营";
  }
}

function Help() {
  return (
    <section className="help">
      <h3>操作</h3>
      <p>拖动平移 · 滚轮缩放 · WASD 移动镜头</p>
      <p>空格暂停/继续 · 只能向己方相邻空地扩张</p>
      <p>存档在本机浏览器，清缓存会丢失，请导出备份。</p>
    </section>
  );
}
