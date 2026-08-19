import { useState } from "react";
import { engine } from "../game/engine";
import { renameSlot, slotMeta, visibleSlotIds } from "../game/save";
import { t } from "../i18n/locale";
import { ConfirmDialog } from "./ConfirmDialog";
import { SlotName } from "./SlotName";
import { formatDays, formatStamp } from "./useHud";
import { useLocale } from "./useLocale";

type SavePanelProps = {
  onClose: () => void;
};

export function SavePanel({ onClose }: SavePanelProps) {
  useLocale();
  const [tick, setTick] = useState(0);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const slots = visibleSlotIds();

  const bump = () => setTick((n) => n + 1);
  const displayName = (id: string) => slotMeta(id)?.name.trim() || t("title.slotN", { id });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal save-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-labelledby="save-title"
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label={t("save.close")}
        >
          ×
        </button>
        <h2 id="save-title">{t("save.title")}</h2>
        <ul className="slots save-slot-list" key={tick}>
          {slots.map((id) => {
            const meta = slotMeta(id);
            return (
              <li key={id}>
                <div>
                  <SlotName
                    name={meta?.name ?? ""}
                    placeholder={t("title.slotN", { id })}
                    editable={Boolean(meta)}
                    onCommit={(name) => {
                      renameSlot(id, name);
                      bump();
                    }}
                  />
                  {meta ? (
                    <span>
                      {t("save.meta", {
                        stamp: formatStamp(meta.savedAt),
                        day: formatDays(meta.time),
                      })}
                    </span>
                  ) : (
                    <span>{t("save.empty")}</span>
                  )}
                </div>
                {meta ? (
                  <button type="button" onClick={() => setConfirmId(id)}>
                    {t("save.overwrite")}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      engine.saveToSlot(id);
                      bump();
                    }}
                  >
                    {t("save.write")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {confirmId ? (
        <ConfirmDialog
          message={t("save.confirmOverwrite", { name: displayName(confirmId) })}
          onCancel={() => setConfirmId(null)}
          onConfirm={() => {
            engine.saveToSlot(confirmId);
            setConfirmId(null);
            bump();
          }}
        />
      ) : null}
    </div>
  );
}
