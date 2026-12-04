"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useI18n } from "./I18nProvider";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { pushSupport, subscribeThisDevice } from "@/lib/push-client";

/** Sizes this browser asked about, so the button shows "we'll tell you" on return visits. */
const KEY = "og-watching";
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
const write = (list: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-30))); } catch { /* private mode */ } };

/** "Notify me when it's back" for a sold-out size: a free phone notification through Web Push. */
export default function NotifyBack({ colorway, size, returnTo }: { colorway: string; size: number; returnTo: string }) {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const d = t.product;
  const id = `${colorway}:${size}`;
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => { setOn(read().includes(id)); setMsg(""); }, [id]);

  async function start() {
    if (!user) { window.location.assign(`/login?next=${encodeURIComponent(returnTo)}`); return; }
    const support = pushSupport();
    if (support !== "ok") {
      setMsg(support === "ios" ? d.notifyIos : support === "blocked" ? d.notifyBlocked : d.notifyUnsupported);
      return;
    }
    setBusy(true); setMsg("");
    try {
      const r = await subscribeThisDevice("push_subscribe", locale);
      if (r !== "ok") { if (r === "denied") setMsg(d.notifyBlocked); return; }
      const { error } = await supabaseBrowser().rpc("watch_stock", { p_colorway: colorway, p_size: size, p_on: true, p_locale: locale });
      if (error) { setMsg(error.message.includes("TOO_MANY_WATCHES") ? d.notifyTooMany : d.notifyFailed); return; }
      write([...read().filter(x => x !== id), id]);
      setOn(true);
    } catch {
      setMsg(d.notifyFailed);
    } finally { setBusy(false); }
  }

  async function stop() {
    setBusy(true);
    await supabaseBrowser().rpc("watch_stock", { p_colorway: colorway, p_size: size, p_on: false }).then(() => {}, () => {});
    write(read().filter(x => x !== id));
    setOn(false); setBusy(false);
  }

  if (on) {
    return (
      <div className="notify-on" role="status">
        <p>{d.notifyOn(size)}</p>
        <button type="button" className="btn btn-ghost btn-small" onClick={stop} disabled={busy}>{d.notifyStop}</button>
      </div>
    );
  }
  return (
    <div className="notify-back">
      <button type="button" className="btn btn-primary pd-add" onClick={start} disabled={busy} aria-busy={busy}>{d.notify}</button>
      <p className="pd-error" aria-live="polite">{msg}</p>
    </div>
  );
}
