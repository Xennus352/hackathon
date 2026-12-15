"use client";
import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  useCallback,
  type ReactNode,
} from "react";
import { Toaster } from "sonner";
import { translate, type Language } from "@/src/lib/i18n";
const PreferencesContext = createContext<{
  language: Language;
  setLanguage: (v: Language) => void;
  theme: "light" | "dark";
  setTheme: (v: "light" | "dark") => void;
  t: (key: string) => string;
}>({
  language: "my",
  setLanguage: () => {},
  theme: "light",
  setTheme: () => {},
  t: (key) => translate(key, "my"),
});
const subscribe = (callback: () => void) => {
  window.addEventListener("agrilink-preferences", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("agrilink-preferences", callback);
    window.removeEventListener("storage", callback);
  };
};
const languageSnapshot = (): Language =>
  localStorage.getItem("agrilink-language") === "en" ? "en" : "my";
const themeSnapshot = (): "light" | "dark" =>
  localStorage.getItem("agrilink-theme") === "dark" ? "dark" : "light";
export function Providers({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(
    subscribe,
    languageSnapshot,
    () => "my" as const,
  );
  const theme = useSyncExternalStore(
    subscribe,
    themeSnapshot,
    () => "light" as const,
  );
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.theme = themeSnapshot();
  }, [language, theme]);
  const setLanguage = (v: Language) => {
    localStorage.setItem("agrilink-language", v);
    window.dispatchEvent(new Event("agrilink-preferences"));
  };
  const setTheme = (v: "light" | "dark") => {
    localStorage.setItem("agrilink-theme", v);
    window.dispatchEvent(new Event("agrilink-preferences"));
  };
  const t = useCallback((key: string) => translate(key, language), [language]);
  return (
    <PreferencesContext value={{ language, setLanguage, theme, setTheme, t }}>
      {children}
      <Toaster position="bottom-right" richColors theme={theme} />
    </PreferencesContext>
  );
}
export const usePreferences = () => useContext(PreferencesContext);
