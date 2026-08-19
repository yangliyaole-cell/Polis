import { useEffect, useState } from "react";
import { getLocale, subscribeLocale, type Locale } from "../i18n/locale";

export function useLocale(): Locale {
  const [locale, setLocaleState] = useState<Locale>(getLocale);
  useEffect(() => subscribeLocale(() => setLocaleState(getLocale())), []);
  return locale;
}
