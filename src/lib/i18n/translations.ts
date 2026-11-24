export {
  LANGUAGE_OPTIONS,
  SUPPORTED_LANG_CODES,
  isSupportedLang,
  type SupportedLang,
  type TranslationDict,
} from "./types";
export { default as EN_TRANSLATIONS } from "./locales/en";
export { getCachedTranslations, loadTranslations } from "./loader";
