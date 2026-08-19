import { setLocale, t, type Locale } from "../i18n/locale";
import { useLocale } from "./useLocale";

const OPTIONS: Locale[] = ["zh", "en"];

type LanguageSwitchProps = {
  className?: string;
};

export function LanguageSwitch({ className }: LanguageSwitchProps) {
  const locale = useLocale();

  return (
    <div className={className ? `lang-switch ${className}` : "lang-switch"} role="group" aria-label={t("lang.switch")}>
      {OPTIONS.map((item) => (
        <button
          key={item}
          type="button"
          className={item === locale ? "active" : undefined}
          onClick={() => setLocale(item)}
        >
          {t(item === "zh" ? "lang.zh" : "lang.en")}
        </button>
      ))}
    </div>
  );
}
