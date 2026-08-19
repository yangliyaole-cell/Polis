import { t } from "../i18n/locale";
import { useLocale } from "./useLocale";

type HowToDialogProps = {
  onClose: () => void;
};

export function HowToDialog({ onClose }: HowToDialogProps) {
  useLocale();
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal howto-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-labelledby="howto-title"
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label={t("save.close")}
        >
          ×
        </button>
        <h2 id="howto-title">{t("howto.dialogTitle")}</h2>
        <section>
          <h3>{t("howto.sec.camera")}</h3>
          <p>{t("title.howto1")}</p>
        </section>
        <section>
          <h3>{t("howto.sec.clear")}</h3>
          <p>{t("howto.clearExtra")}</p>
        </section>
        <section>
          <h3>{t("howto.sec.build")}</h3>
          <p>{t("title.howto2")}</p>
          <p>{t("howto.buildExtra")}</p>
        </section>
        <section>
          <h3>{t("howto.sec.time")}</h3>
          <p>{t("title.howto3")}</p>
          <p>{t("howto.timeExtra")}</p>
        </section>
        <p className="muted">{t("howto.moreLater")}</p>
      </div>
    </div>
  );
}
