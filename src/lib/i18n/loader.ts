import enTranslations from "./locales/en";
import type { SupportedLang, TranslationDict } from "./types";

const localeCache = new Map<SupportedLang, TranslationDict>([
  ["en", enTranslations],
]);

export function getCachedTranslations(lang: SupportedLang): TranslationDict | undefined {
  return localeCache.get(lang);
}

async function importLocale(lang: SupportedLang): Promise<TranslationDict> {
  switch (lang) {
    case "en":
      return (await import("./locales/en")).default;
    case "nl":
      return (await import("./locales/nl")).default;
    case "de":
      return (await import("./locales/de")).default;
    case "fr":
      return (await import("./locales/fr")).default;
    case "es":
      return (await import("./locales/es")).default;
    case "it":
      return (await import("./locales/it")).default;
    case "pt":
      return (await import("./locales/pt")).default;
    case "ja":
      return (await import("./locales/ja")).default;
    case "ko":
      return (await import("./locales/ko")).default;
    case "ar":
      return (await import("./locales/ar")).default;
    case "pl":
      return (await import("./locales/pl")).default;
    case "tr":
      return (await import("./locales/tr")).default;
    case "id":
      return (await import("./locales/id")).default;
    case "hi":
      return (await import("./locales/hi")).default;
    case "vi":
      return (await import("./locales/vi")).default;
    case "th":
      return (await import("./locales/th")).default;
    case "ur":
      return (await import("./locales/ur")).default;
    case "bn":
      return (await import("./locales/bn")).default;
    case "tl":
      return (await import("./locales/tl")).default;
    case "sw":
      return (await import("./locales/sw")).default;
    case "fa":
      return (await import("./locales/fa")).default;
    case "ne":
      return (await import("./locales/ne")).default;
    case "am":
      return (await import("./locales/am")).default;
    case "ha":
      return (await import("./locales/ha")).default;
    default:
      return enTranslations;
  }
}

export async function loadTranslations(lang: SupportedLang): Promise<TranslationDict> {
  const cached = localeCache.get(lang);
  if (cached) return cached;

  const loaded = await importLocale(lang);
  localeCache.set(lang, loaded);
  return loaded;
}
