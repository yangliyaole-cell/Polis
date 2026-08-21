import { useEffect, useState } from "react";
import { engine } from "../game/engine";
import { t } from "../i18n/locale";
import { useHud } from "./useHud";
import { useLocale } from "./useLocale";

export function DayBanner() {
  useLocale();
  const snap = useHud();
  const [fast, setFast] = useState(false);

  useEffect(() => {
    engine.setTimeFast(fast);
    return () => engine.setTimeFast(false);
  }, [fast]);

  return (
    <div
      className={fast ? "day-banner fast" : "day-banner"}
      onPointerDown={() => setFast(true)}
      onPointerUp={() => setFast(false)}
      onPointerLeave={() => setFast(false)}
      onPointerCancel={() => setFast(false)}
      title={t("hud.dayHold")}
    >
      <span>{t("hud.day", { n: snap.days })}</span>
      {fast ? <small>{t("hud.dayFast")}</small> : null}
    </div>
  );
}
