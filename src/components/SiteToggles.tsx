"use client";

import { addTransitionType, useEffect, useState, useTransition } from "react";
import { THEME_COOKIE, type Theme } from "@/lib/i18n";
import { setLocale } from "@/app/actions";
import { useI18n } from "./I18nProvider";
import { MoonIcon, SunIcon } from "./Icons";

const currentTheme = (): Theme => {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

/** Light/dark switch. The new theme spreads out in a circle from the button. */
export function ThemeToggle() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => setTheme(currentTheme()), []);

  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const next: Theme = currentTheme() === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
      document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      setTheme(next);
    };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduce) return apply();

    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const root = document.documentElement;
    root.classList.add("vt-theme");
    const vt = document.startViewTransition(apply);
    vt.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 520, easing: "cubic-bezier(.3,.7,.2,1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(() => {});
    vt.finished.finally(() => root.classList.remove("vt-theme"));
  }

  return (
    <button className="icon-btn theme-btn" onClick={toggle} aria-label={theme === "dark" ? t.header.toLight : t.header.toDark} title={theme === "dark" ? t.header.toLight : t.header.toDark}>
      <MoonIcon /><SunIcon />
    </button>
  );
}

/** Switches between English and Arabic; the page crossfades into the other language. */
export function LangToggle({ className = "lang-btn" }: { className?: string }) {
  const { t, locale } = useI18n();
  const [pending, start] = useTransition();
  const next = locale === "ar" ? "en" : "ar";
  return (
    <button
      className={className}
      lang={next}
      aria-label={t.header.languageLabel}
      title={t.header.languageLabel}
      aria-busy={pending}
      onClick={() => start(async () => { addTransitionType("lang"); await setLocale(next); })}
    >
      {t.header.language}
    </button>
  );
}
