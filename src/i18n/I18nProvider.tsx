import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_LANGUAGE,
  isLanguage,
  LANGUAGE_STORAGE_KEY,
  type Language,
} from "./config";
import { translate, type TranslationKey } from "./translations";
import { pathForLanguageSwitch } from "@/lib/sitePaths";

type TranslationParams = Record<string, string | number>;

interface I18nContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
  formatNumber: (value: number) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const detectLanguage = (): Language => {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;

  if (/^\/en(?:\/|$)/i.test(window.location.pathname)) return "en";
  if (window.location.pathname === "/") return "zh-CN";

  try {
    const storedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(storedLanguage)) return storedLanguage;
  } catch {
    // Fall back to browser language when storage is unavailable.
  }

  return window.navigator.languages.some((item) =>
    item.toLowerCase().startsWith("zh"),
  )
    ? "zh-CN"
    : "en";
};

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(detectLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Persisting the preference is best-effort in strict privacy modes.
    }
  }, [language]);

  const setLanguage = useCallback((nextLanguage: Language) => {
    const nextPath = pathForLanguageSwitch(
      window.location.pathname,
      nextLanguage,
    );
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
    setLanguageState(nextLanguage);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "zh-CN" ? "en" : "zh-CN");
  }, [language, setLanguage]);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) =>
      translate(language, key, params),
    [language],
  );

  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(language),
    [language],
  );
  const formatNumber = useCallback(
    (value: number) => numberFormatter.format(value),
    [numberFormatter],
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      t,
      formatNumber,
    }),
    [formatNumber, language, setLanguage, t, toggleLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = () => {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return context;
};
