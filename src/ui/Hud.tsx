import { WAVE_INTERVAL } from "../game/constants";
import { engine } from "../game/engine";
import { formatMoney, formatTime, useHud } from "./useHud";

type HudProps = {
  onOpenSave: () => void;
};

export function Hud({ onOpenSave }: HudProps) {
  const snap = useHud();
  const remain = Math.max(0, WAVE_INTERVAL - (snap.time - snap.lastWaveAt));

  return (
    <header className="hud">
      <div className="brand">
        <strong>城邦 Polis</strong>
        <span>80×80 网格 · 可暂停实时</span>
      </div>
      <dl className="stats">
        <div>
          <dt>金钱</dt>
          <dd>{formatMoney(snap.money)}</dd>
        </div>
        <div>
          <dt>预备兵</dt>
          <dd>{formatMoney(snap.reserves)}</dd>
        </div>
        <div>
          <dt>波次</dt>
          <dd>{snap.wave}</dd>
        </div>
        <div>
          <dt>下波</dt>
          <dd>{formatTime(remain)}</dd>
        </div>
        <div>
          <dt>时间</dt>
          <dd>{formatTime(snap.time)}</dd>
        </div>
      </dl>
      <div className="hud-actions">
        <button type="button" className="primary" onClick={() => engine.togglePause()}>
          {snap.paused ? "开始" : "暂停"}
        </button>
        <button type="button" onClick={onOpenSave}>
          存档
        </button>
        <button type="button" onClick={() => engine.newGame()}>
          新游戏
        </button>
      </div>
      {snap.message ? <p className="toast">{snap.message}</p> : null}
      {snap.commandMode.type === "moveArmy" ? (
        <p className="toast mode">点击地图设定行军目标 · Esc 取消</p>
      ) : null}
      {snap.status === "defeat" ? (
        <p className="toast defeat">大本营陷落 — 请读档或开始新游戏</p>
      ) : null}
    </header>
  );
}
