"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  EN_TRANSLATIONS,
  LANGUAGE_OPTIONS,
  getCachedTranslations,
  isSupportedLang,
  loadTranslations,
  type SupportedLang,
  type TranslationDict,
} from "./translations";

interface LanguageContextValue {
  lang: SupportedLang;
  dir: "ltr" | "rtl";
  isLoadingLocale: boolean;
  setLang: (lang: SupportedLang) => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  dir: "ltr",
  isLoadingLocale: false,
  setLang: () => {},
  t: EN_TRANSLATIONS,
});

const STORAGE_KEY = "gtm_engine_ui_lang";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SupportedLang>("en");
  const [dict, setDict] = useState<TranslationDict>(EN_TRANSLATIONS);
  const [isLoadingLocale, setIsLoadingLocale] = useState(false);
  const activeRequestId = useRef(0);

  const applyLocale = async (targetLang: SupportedLang) => {
    const reqId = ++activeRequestId.current;
    const cached = getCachedTranslations(targetLang);
    if (cached) {
      setDict(cached);
      setIsLoadingLocale(false);
      return;
    }

    setIsLoadingLocale(true);
    try {
      const loaded = await loadTranslations(targetLang);
      if (activeRequestId.current === reqId) {
        setDict(loaded);
      }
    } catch {
      if (activeRequestId.current === reqId) {
        setDict(EN_TRANSLATIONS);
      }
    } finally {
      if (activeRequestId.current === reqId) {
        setIsLoadingLocale(false);
      }
    }
  };

  useEffect(() => {
    let initialLang: SupportedLang = "en";
    try {
      const urlLang = new URLSearchParams(window.location.search).get("lang");
      if (isSupportedLang(urlLang)) {
        initialLang = urlLang;
        window.localStorage.setItem(STORAGE_KEY, urlLang);
      } else {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (isSupportedLang(saved)) {
          initialLang = saved;
        }
      }
    } catch {
      // Ignore storage read error
    }

    if (initialLang !== "en") {
      setLangState(initialLang);
      void applyLocale(initialLang);
    }
  }, []);

  useEffect(() => {
    const meta = LANGUAGE_OPTIONS.find((l) => l.code === lang) ?? LANGUAGE_OPTIONS[0];
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }, [lang, dict]);

  const setLang = (next: SupportedLang) => {
    setLangState(next);
    void applyLocale(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write error
    }
  };

  const dir = LANGUAGE_OPTIONS.find((l) => l.code === lang)?.dir ?? "ltr";

  return (
    <LanguageContext.Provider
      value={{
        lang,
        dir,
        isLoadingLocale,
        setLang,
        t: dict,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n() {
  return useContext(LanguageContext);
}
