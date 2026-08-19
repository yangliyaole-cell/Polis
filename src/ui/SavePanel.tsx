import { useRef, useState } from "react";
import { engine } from "../game/engine";
import {
  allSlotMeta,
  AUTOSAVE_ID,
  downloadSave,
  readSaveFile,
  readSlot,
  SAVE_SLOTS,
} from "../game/save";
import { formatMoney, formatStamp, formatTime } from "./useHud";

type SavePanelProps = {
  onClose: () => void;
};

export function SavePanel({ onClose }: SavePanelProps) {
  const [tick, setTick] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const metas = allSlotMeta();
  const byId = Object.fromEntries(metas.map((m) => [m.id, m]));

  const refresh = () => setTick((n) => n + 1);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-labelledby="save-title"
      >
        <h2 id="save-title">存档</h2>
        <p className="muted">
          存档保存在本机浏览器（localStorage）。换电脑、无痕窗口或清理站点数据都会丢失。
          导出 JSON 可以备份。
        </p>
        <ul className="slots" key={tick}>
          {SAVE_SLOTS.map((id) => {
            const meta = byId[id];
            return (
              <li key={id}>
                <div>
                  <strong>档位 {id}</strong>
                  {meta ? (
                    <span>
                      {formatStamp(meta.savedAt)} · {formatTime(meta.time)} ·{" "}
                      {formatMoney(meta.money)} 金 · 第 {meta.wave} 波
                    </span>
                  ) : (
                    <span>空</span>
                  )}
                </div>
                <div className="row">
                  <button type="button" onClick={() => engine.saveToSlot(id) && refresh()}>
                    保存
                  </button>
                  <button
                    type="button"
                    disabled={!meta}
                    onClick={() => {
                      const file = readSlot(id);
                      if (file) {
                        engine.loadSave(file);
                        onClose();
                      }
                    }}
                  >
                    读取
                  </button>
                </div>
              </li>
            );
          })}
          <li>
            <div>
              <strong>自动存档</strong>
              {byId[AUTOSAVE_ID] ? (
                <span>
                  {formatStamp(byId[AUTOSAVE_ID].savedAt)} ·{" "}
                  {formatTime(byId[AUTOSAVE_ID].time)}
                </span>
              ) : (
                <span>尚无（暂停、建造或每 30 秒会写入）</span>
              )}
            </div>
            <div className="row">
              <button
                type="button"
                disabled={!byId[AUTOSAVE_ID]}
                onClick={() => {
                  const file = readSlot(AUTOSAVE_ID);
                  if (file) {
                    engine.loadSave(file);
                    onClose();
                  }
                }}
              >
                读取自动档
              </button>
            </div>
          </li>
        </ul>
        <div className="row">
          <button type="button" className="primary" onClick={() => downloadSave(engine.state)}>
            导出 JSON
          </button>
          <button type="button" onClick={() => fileRef.current?.click()}>
            导入 JSON
          </button>
          <button type="button" onClick={onClose}>
            关闭
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void readSaveFile(file).then((parsed) => {
                if (!parsed) {
                  engine.flash("无法识别该存档文件");
                  return;
                }
                engine.loadSave(parsed);
                onClose();
              });
            }}
          />
        </div>
      </div>
    </div>
  );
}
