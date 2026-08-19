import { t } from "../i18n/locale";
import { useHud } from "./useHud";
import { useLocale } from "./useLocale";

type CornerHudProps = {
  onOpenSave: () => void;
  onBackToTitle: () => void;
};

export function CornerHud({ onOpenSave, onBackToTitle }: CornerHudProps) {
  useLocale();
  const snap = useHud();

  return (
    <>
      <div className="corner-tools">
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenSave}
          aria-label={t("hud.save")}
        >
          <SaveIcon />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onBackToTitle}
          aria-label={t("hud.titleScreen")}
        >
          <HomeIcon />
        </button>
      </div>
      {snap.message ? <p className="game-toast">{snap.message}</p> : null}
      {snap.commandMode.type === "moveArmy" ? (
        <p className="game-toast mode">{t("hud.moveHint")}</p>
      ) : null}
      {snap.status === "defeat" ? (
        <p className="game-toast defeat">{t("hud.defeatBanner")}</p>
      ) : null}
    </>
  );
}

function SaveIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M5 3h11l5 5v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm1 2v7h12V8.8L15.2 5H6zm2 11v4h8v-4H8z"
      />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill="currentColor" d="M12 3.4 3 11h2v9h6v-6h2v6h6v-9h2L12 3.4z" />
    </svg>
  );
}
