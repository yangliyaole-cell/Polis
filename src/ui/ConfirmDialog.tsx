import { t } from "../i18n/locale";
import { useLocale } from "./useLocale";

type ConfirmDialogProps = {
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({ message, onCancel, onConfirm }: ConfirmDialogProps) {
  useLocale();
  return (
    <div
      className="modal-backdrop confirm-overlay"
      onClick={(event) => {
        event.stopPropagation();
        onCancel();
      }}
    >
      <div
        className="modal confirm-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <p>{message}</p>
        <div className="confirm-actions">
          <button type="button" onClick={onCancel}>
            {t("confirm.cancel")}
          </button>
          <button type="button" className="primary" onClick={onConfirm}>
            {t("confirm.ok")}
          </button>
        </div>
      </div>
    </div>
  );
}
