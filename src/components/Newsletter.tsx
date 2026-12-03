"use client";

import { useState } from "react";
import { useI18n } from "./I18nProvider";

export default function Newsletter() {
  const [msg, setMsg] = useState("");
  const n = useI18n().t.newsletter;
  return (
    <section className="newsletter" aria-labelledby="news-title">
      <div>
        <h2 id="news-title">{n.title}</h2>
        <p>{n.body}</p>
      </div>
      <form className="news-form" noValidate onSubmit={e => {
        e.preventDefault();
        const input = e.currentTarget.elements.namedItem("email") as HTMLInputElement;
        if (!input.value || !input.checkValidity()) { setMsg(n.invalid); input.focus(); return; }
        try {
          const list: string[] = JSON.parse(localStorage.getItem("og:newsletter") || "[]");
          if (!list.includes(input.value)) list.push(input.value);
          localStorage.setItem("og:newsletter", JSON.stringify(list));
        } catch { /* storage blocked */ }
        setMsg(n.done);
        input.value = "";
      }}>
        <label className="visually-hidden" htmlFor="news-email">{n.label}</label>
        <input id="news-email" type="email" dir="ltr" name="email" placeholder="you@example.com" autoComplete="email" required />
        <button className="btn btn-primary" type="submit">{n.button}</button>
        <p className="form-msg" aria-live="polite">{msg}</p>
      </form>
    </section>
  );
}
