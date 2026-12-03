import "server-only";
import { cookies, headers } from "next/headers";
import { i18n, isLocale, localeFromHeader, LOCALE_COOKIE, THEME_COOKIE, type Locale, type Theme } from "./i18n";

/** The visitor's language: their saved choice, else their browser's, else English. */
export async function getLocale(): Promise<Locale> {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  return localeFromHeader((await headers()).get("accept-language"));
}

export const getI18n = async () => i18n(await getLocale());

/** The theme the visitor picked, or null to follow their device. */
export async function getTheme(): Promise<Theme | null> {
  const v = (await cookies()).get(THEME_COOKIE)?.value;
  return v === "light" || v === "dark" ? v : null;
}
