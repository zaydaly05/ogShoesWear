"use client";

import { createContext, useContext, useMemo } from "react";
import { i18n, type I18n, type Locale } from "@/lib/i18n";

const Ctx = createContext<I18n>(i18n("en"));

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo(() => i18n(locale), [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Text and formatters in the visitor's language. */
export const useI18n = () => useContext(Ctx);
