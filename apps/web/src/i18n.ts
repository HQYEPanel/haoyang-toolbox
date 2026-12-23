import { createI18n } from "vue-i18n";
import { ref } from "vue";
import { LOCALE_CODES, messages, type LocaleCode } from "@haoyang/locales";

export type SupportedLocale = LocaleCode;
export const SUPPORTED_LOCALES = LOCALE_CODES;

const STORAGE_KEY = "hy-locale";

function isSupportedLocale(value: string): value is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function detectLocale(): SupportedLocale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && isSupportedLocale(saved)) return saved;
  } catch {
    /* 隐私模式或存储不可用时忽略 */
  }
  const nav = typeof navigator === "undefined" ? "zh-CN" : navigator.language || "zh-CN";
  if (/^zh-(tw|hk|mo|hant)/i.test(nav)) return "zh-TW";
  if (/^zh/i.test(nav)) return "zh-CN";
  if (/^en/i.test(nav)) return "en-US";
  return "zh-CN";
}

export const i18n = createI18n({
  legacy: false,
  locale: detectLocale(),
  fallbackLocale: "zh-CN",
  messages,
});

export const currentLocale = ref<SupportedLocale>(
  i18n.global.locale.value as SupportedLocale
);

export function setLocale(code: SupportedLocale): void {
  i18n.global.locale.value = code;
  currentLocale.value = code;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* ignore */
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = code;
    const appName = i18n.global.t("common.app.name");
    const description = i18n.global.t("common.app.description");
    document.title = `${appName} · ${i18n.global.t("common.app.tagline")}`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", appName);
    document
      .querySelector('meta[property="og:description"]')
      ?.setAttribute("content", description);
  }
}

setLocale(currentLocale.value);
