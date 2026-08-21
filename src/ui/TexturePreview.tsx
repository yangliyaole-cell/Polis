import dirtSrc from "../assets/tiles/dirt-tile.png";
import grassSrc from "../assets/tiles/grass-tile.png";
import stoneSrc from "../assets/tiles/stone-brick.png";
import { t } from "../i18n/locale";
import { useLocale } from "./useLocale";

type TexturePreviewProps = {
  onClose: () => void;
};

export function TexturePreview({ onClose }: TexturePreviewProps) {
  useLocale();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal texture-preview-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label={t("save.close")}>
          ×
        </button>
        <h2>{t("texture.title")}</h2>
        <p className="muted">{t("texture.hint")}</p>

        <div className="texture-grid">
          <TextureCard src={grassSrc} label={t("texture.grass")} />
          <TextureCard src={dirtSrc} label={t("texture.dirt")} />
          <TextureCard src={stoneSrc} label={t("texture.stone")} />
        </div>
      </div>
    </div>
  );
}

function TextureCard({ src, label }: { src: string; label: string }) {
  return (
    <div className="texture-card">
      <img src={src} alt={label} />
      <span>{label}</span>
    </div>
  );
}
