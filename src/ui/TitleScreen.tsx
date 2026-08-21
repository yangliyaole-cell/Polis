import { useRef, useState } from "react";
import titleBg from "../assets/backgrounds/title-bg.png";
import { engine } from "../game/engine";
import {
  deleteSlot,
  downloadSlot,
  firstEmptySlot,
  hasAnySave,
  latestSave,
  readSaveFile,
  readSlot,
  renameSlot,
  slotMeta,
  visibleSlotIds,
  writeSlot,
} from "../game/save";
import type { SaveFile } from "../game/types";
import { t, type MsgKey } from "../i18n/locale";
import { ConfirmDialog } from "./ConfirmDialog";
import { HowToDialog } from "./HowToDialog";
import { LanguageSwitch } from "./LanguageSwitch";
import { SlotName } from "./SlotName";
import { TexturePreview } from "./TexturePreview";
import { formatDays, formatStamp } from "./useHud";
import { useLocale } from "./useLocale";

type TitleScreenProps = {
  hasSession: boolean;
  onEnter: () => void;
};

type Picker =
  | { type: "none" }
  | { type: "import"; file: SaveFile }
  | { type: "export" };

export function TitleScreen({ hasSession, onEnter }: TitleScreenProps) {
  useLocale();
  const [notice, setNotice] = useState<MsgKey | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [picker, setPicker] = useState<Picker>({ type: "none" });
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [marked, setMarked] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [textureOpen, setTextureOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const savesExist = hasAnySave();
  const latest = latestSave();
  const slots = visibleSlotIds();
  const continueId = hasSession ? engine.state.activeSlot : (latest?.id ?? null);
  const continueMeta = continueId ? slotMeta(continueId) : null;

  const bump = () => setRefresh((n) => n + 1);

  const displayName = (id: string) => {
    const meta = slotMeta(id);
    return meta?.name.trim() || t("title.slotN", { id });
  };

  const enterSave = (id: string) => {
    const file = readSlot(id);
    if (!file) {
      setNotice("title.notice.missing");
      return;
    }
    engine.loadSave(file, id);
    onEnter();
  };

  const startNew = (id: string) => {
    engine.newGame(id);
    onEnter();
  };

  const continueGame = () => {
    if (hasSession) {
      onEnter();
      return;
    }
    if (continueId) enterSave(continueId);
  };

  const importInto = (id: string) => {
    if (picker.type !== "import") return;
    const ok = writeSlot(id, picker.file.state, picker.file.name);
    if (!ok) {
      setNotice("title.notice.badFile");
      return;
    }
    setPicker({ type: "none" });
    setConfirmId(null);
    bump();
  };

  const exitDeleteMode = () => {
    setDeleting(false);
    setMarked([]);
    setConfirmDelete(false);
  };

  const applyDeletes = () => {
    for (const id of marked) deleteSlot(id);
    if (engine.state.activeSlot && marked.includes(engine.state.activeSlot)) {
      engine.state.activeSlot = null;
    }
    exitDeleteMode();
    bump();
  };

  return (
    <div className="title-screen">
      <img className="title-bg" src={titleBg} alt="" />
      <div className="title-veil" />
      <div className="title-top-right">
        <button
          type="button"
          className="help-btn"
          onClick={() => setTextureOpen(true)}
          aria-label={t("texture.title")}
        >
          ◫
        </button>
        <button
          type="button"
          className="help-btn"
          onClick={() => setHelpOpen(true)}
          aria-label={t("howto.dialogTitle")}
        >
          ?
        </button>
        <LanguageSwitch />
      </div>
      <div className="title-layout">
        <div className="title-content">
          <p className="title-kicker">{t("brand.kicker")}</p>
          <h1>{t("brand.name")}</h1>
          <p className="title-en">{t("brand.other")}</p>
          <p className="title-tag">{t("brand.tagline")}</p>

          <div className="title-actions">
            {savesExist || hasSession ? (
              <button
                type="button"
                className="primary title-cta title-continue"
                onClick={continueGame}
              >
                <span className="title-continue-row">
                  <span>{t("title.continue")}</span>
                  <span className="play-tri" aria-hidden="true" />
                </span>
                {continueId ? (
                  <small>
                    {t("title.continueMeta", {
                      slot: displayName(continueId),
                      stamp: formatStamp(continueMeta?.savedAt ?? Date.now()),
                      day: formatDays(continueMeta?.time ?? 1),
                    })}
                  </small>
                ) : null}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="primary title-cta title-continue"
                  onClick={() => startNew(firstEmptySlot())}
                >
                  <span className="title-continue-row">
                    <span>{t("title.newGame")}</span>
                    <span className="play-tri" aria-hidden="true" />
                  </span>
                  <small>{t("title.newHint")}</small>
                </button>
                <p className="title-empty">{t("title.noSaves")}</p>
              </>
            )}
          </div>
          <div className="title-lore">
            <p>{t("title.lore1")}</p>
            <p>{t("title.lore2")}</p>
          </div>
        </div>

        <aside className="title-slots">
          <h2>{t("title.saves")}</h2>
          <ul className="title-slot-list" key={refresh}>
            {slots.map((id) => {
              const meta = slotMeta(id);
              const isMarked = marked.includes(id);
              return (
                <li key={id} className={isMarked ? "slot-marked" : undefined}>
                  <div>
                    <SlotName
                      name={meta?.name ?? ""}
                      placeholder={t("title.slotN", { id })}
                      editable={Boolean(meta) && !deleting}
                      onCommit={(name) => {
                        renameSlot(id, name);
                        bump();
                      }}
                    />
                    {meta ? (
                      <span>
                        {t("title.slotMeta", {
                          stamp: formatStamp(meta.savedAt),
                          day: formatDays(meta.time),
                        })}
                        {meta.status === "defeat" ? t("title.fallen") : ""}
                      </span>
                    ) : (
                      <span>{t("title.slotEmpty")}</span>
                    )}
                  </div>
                  {deleting ? (
                    meta ? (
                      <button
                        type="button"
                        className="slot-x-btn"
                        onClick={() =>
                          setMarked((list) =>
                            list.includes(id) ? list.filter((item) => item !== id) : [...list, id],
                          )
                        }
                        aria-label={t("title.markDelete")}
                      >
                        ×
                      </button>
                    ) : null
                  ) : meta ? (
                    <button type="button" className="primary" onClick={() => enterSave(id)}>
                      {t("title.read")}
                    </button>
                  ) : (
                    <button type="button" onClick={() => startNew(id)}>
                      {t("title.newSlot")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="title-slot-footer">
            {deleting ? (
              <div className="title-slot-footer-left">
                <button
                  type="button"
                  className="danger"
                  disabled={marked.length === 0}
                  onClick={() => setConfirmDelete(true)}
                >
                  {t("title.confirmDelete")}
                </button>
                <button type="button" onClick={exitDeleteMode}>
                  {t("title.cancelDelete")}
                </button>
              </div>
            ) : (
              <>
                <div className="title-slot-footer-left">
                  <button type="button" onClick={() => fileRef.current?.click()}>
                    {t("title.import")}
                  </button>
                  <button
                    type="button"
                    disabled={!savesExist}
                    onClick={() => setPicker({ type: "export" })}
                  >
                    {t("title.export")}
                  </button>
                </div>
                <button
                  type="button"
                  className="title-delete-entry"
                  disabled={!savesExist}
                  onClick={() => setDeleting(true)}
                >
                  {t("title.deleteSaves")}
                </button>
              </>
            )}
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
                    setNotice("title.notice.badFile");
                    return;
                  }
                  setPicker({ type: "import", file: parsed });
                });
              }}
            />
          </div>
          {notice ? <p className="title-notice">{t(notice)}</p> : null}
        </aside>
      </div>

      {picker.type === "import" || picker.type === "export" ? (
        <div className="modal-backdrop" onClick={() => setPicker({ type: "none" })}>
          <div
            className="modal pick-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setPicker({ type: "none" })}
              aria-label={t("save.close")}
            >
              ×
            </button>
            <h2>{t(picker.type === "import" ? "title.importTo" : "title.exportWhich")}</h2>
            <ul className="slots pick-slots">
              {(picker.type === "export" ? occupiedOnly(slots) : slots).map((id) => {
                const meta = slotMeta(id);
                if (picker.type === "export" && !meta) return null;
                return (
                  <li key={id}>
                    <div>
                      <strong>{displayName(id)}</strong>
                      <span>
                        {meta
                          ? t("title.slotMeta", {
                              stamp: formatStamp(meta.savedAt),
                              day: formatDays(meta.time),
                            })
                          : t("title.slotEmpty")}
                      </span>
                    </div>
                    {picker.type === "export" ? (
                      <button
                        type="button"
                        className="primary"
                        onClick={() => {
                          downloadSlot(id);
                          setPicker({ type: "none" });
                        }}
                      >
                        {t("title.export")}
                      </button>
                    ) : meta ? (
                      <button type="button" onClick={() => setConfirmId(id)}>
                        {t("save.overwrite")}
                      </button>
                    ) : (
                      <button type="button" className="primary" onClick={() => importInto(id)}>
                        {t("save.write")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}

      {confirmId && picker.type === "import" ? (
        <ConfirmDialog
          message={t("save.confirmImport", { name: displayName(confirmId) })}
          onCancel={() => setConfirmId(null)}
          onConfirm={() => importInto(confirmId)}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          message={t("title.confirmDeleteWarn")}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={applyDeletes}
        />
      ) : null}

      {helpOpen ? <HowToDialog onClose={() => setHelpOpen(false)} /> : null}
      {textureOpen ? <TexturePreview onClose={() => setTextureOpen(false)} /> : null}
    </div>
  );
}

function occupiedOnly(slots: string[]): string[] {
  return slots.filter((id) => readSlot(id));
}
