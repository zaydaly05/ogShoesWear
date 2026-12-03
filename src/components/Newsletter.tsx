"use client";

import { useState } from "react";

export default function Newsletter() {
  const [msg, setMsg] = useState("");
  return (
    <section className="newsletter" aria-labelledby="news-title">
      <div>
        <h2 id="news-title">Hear about new drops first</h2>
        <p>One email when new pairs land. No spam, and you can unsubscribe in one click.</p>
      </div>
      <form className="news-form" noValidate onSubmit={e => {
        e.preventDefault();
        const input = e.currentTarget.elements.namedItem("email") as HTMLInputElement;
        if (!input.value || !input.checkValidity()) { setMsg("Enter a valid email address, like name@example.com."); input.focus(); return; }
        try {
          const list: string[] = JSON.parse(localStorage.getItem("og:newsletter") || "[]");
          if (!list.includes(input.value)) list.push(input.value);
          localStorage.setItem("og:newsletter", JSON.stringify(list));
        } catch { /* storage blocked */ }
        setMsg("You're on the list. We'll email you when new pairs land.");
        input.value = "";
      }}>
        <label className="visually-hidden" htmlFor="news-email">Email address</label>
        <input id="news-email" type="email" name="email" placeholder="you@example.com" autoComplete="email" required />
        <button className="btn btn-primary" type="submit">Sign up</button>
        <p className="form-msg" aria-live="polite">{msg}</p>
      </form>
    </section>
  );
}
