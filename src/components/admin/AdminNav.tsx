"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { formatMoney } from "@/lib/format";
import { sendTestPush } from "@/app/admin/alerts-actions";

interface Alert { id: number; order_number: string; customer_name: string; governorate: string | null; total: number; payment_method: string; pairs: number }

const SEEN = "og-admin-seen-alert";
const SOUND = "og-admin-sound";
const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const LINKS: [string, string][] = [
  ["/admin", "Overview"], ["/admin/orders", "Orders"], ["/admin/products", "Products"], ["/admin/products/new", "Add a shoe"],
  ["/admin/promos", "Promo codes"], ["/admin/delivery", "Delivery fees"]
];

/** A short two-note chime made in the browser, so there's no sound file to load. */
function chime() {
  try {
    const ctx = new AudioContext();
    [880, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.55);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch { /* audio blocked until the page is clicked once */ }
}

function keyBytes(base64: string) {
  const s = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}

type PushState = "checking" | "unsupported" | "ios" | "off" | "on" | "blocked";

export default function AdminNav() {
  const path = usePathname();
  const [unseen, setUnseen] = useState(0);
  const [latest, setLatest] = useState<Alert | null>(null);
  const [sound, setSound] = useState(true);
  const [push, setPush] = useState<PushState>("checking");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const maxId = useRef(0);
  const onOrders = path === "/admin/orders";

  const markSeen = useCallback(() => {
    if (maxId.current) localStorage.setItem(SEEN, String(maxId.current));
    setUnseen(0);
  }, []);

  // Count orders that came in since the Orders list was last opened, then listen for new ones.
  useEffect(() => {
    setSound(localStorage.getItem(SOUND) !== "off");
    const sb = supabaseBrowser();
    const seen = Number(localStorage.getItem(SEEN) || 0);
    sb.from("order_alerts").select("id").gt("id", seen).order("id", { ascending: false }).limit(100).then(({ data }) => {
      if (!data) return;
      maxId.current = Math.max(maxId.current, data[0]?.id ?? seen);
      if (!seen && data.length) { localStorage.setItem(SEEN, String(maxId.current)); return; } // first visit: start counting from now
      setUnseen(data.length);
    });
    const channel = sb.channel("order-alerts")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_alerts" }, payload => {
        const a = payload.new as Alert;
        maxId.current = Math.max(maxId.current, a.id);
        setUnseen(n => n + 1);
        setLatest(a);
        if (localStorage.getItem(SOUND) !== "off") chime();
      })
      .subscribe();
    return () => { sb.removeChannel(channel); };
  }, []);

  useEffect(() => { if (onOrders) markSeen(); }, [onOrders, markSeen, latest]);

  // "(2) Orders" in the browser tab while new orders are waiting.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = unseen ? `(${unseen}) ${base}` : base;
  }, [unseen, path]);

  // Is this device already set up for notifications?
  useEffect(() => {
    (async () => {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window.matchMedia("(display-mode: standalone)").matches);
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !VAPID) { setPush(ios ? "ios" : "unsupported"); return; }
      if (Notification.permission === "denied") { setPush("blocked"); return; }
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      setPush(sub ? "on" : "off");
    })().catch(() => setPush("unsupported"));
  }, []);

  async function turnOn() {
    setBusy(true); setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setPush(perm === "denied" ? "blocked" : "off"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) });
      const j = sub.toJSON();
      const device = `${navigator.platform || ""} ${/Mobile/.test(navigator.userAgent) ? "phone" : "computer"}`.trim();
      const { error } = await supabaseBrowser().rpc("admin_push_subscribe", { p: { endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, device } });
      if (error) { await sub.unsubscribe(); throw error; }
      setPush("on");
      const r = await sendTestPush();
      setMsg(r.ok ?? r.error ?? "");
    } catch {
      setMsg("Couldn't turn on notifications. Try again.");
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true); setMsg("");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await supabaseBrowser().rpc("admin_push_unsubscribe", { p_endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setPush("off");
    } finally { setBusy(false); }
  }

  async function test() {
    setBusy(true);
    const r: { ok?: string; error?: string } = await sendTestPush().catch(() => ({ error: "The test couldn't be sent." }));
    setMsg(r.ok ?? r.error ?? ""); setBusy(false);
  }

  return (
    <nav className="admin-nav" aria-label="Admin">
      <ul>
        {LINKS.map(([href, label]) => (
          <li key={href}>
            <Link href={href} aria-current={path === href ? "page" : undefined}>
              {label}
              {href === "/admin/orders" && unseen > 0 && <span className="nav-badge" aria-label={`${unseen} new`}>{unseen}</span>}
            </Link>
          </li>
        ))}
      </ul>

      <div className="alert-settings">
        <h2>New-order alerts</h2>
        <label className="check-row">
          <input type="checkbox" checked={sound} onChange={e => { setSound(e.target.checked); localStorage.setItem(SOUND, e.target.checked ? "on" : "off"); if (e.target.checked) chime(); }} />
          <span>Sound while this page is open</span>
        </label>
        {push === "off" && <button className="btn btn-ghost btn-small" onClick={turnOn} disabled={busy}>{busy ? "Turning on…" : "Notify this device"}</button>}
        {push === "on" && (
          <div className="action-row">
            <span className="fine-print">This device gets notifications.</span>
            <button className="link-btn" onClick={test} disabled={busy}>Send a test</button>
            <button className="link-btn" onClick={turnOff} disabled={busy}>Turn off</button>
          </div>
        )}
        {push === "blocked" && <p className="fine-print">Notifications are blocked for this site. Allow them in your browser&apos;s site settings, then reload.</p>}
        {push === "ios" && <p className="fine-print">On iPhone: tap Share, then Add to Home Screen. Open OG from your home screen, sign in, and come back here to turn on notifications.</p>}
        {push === "unsupported" && <p className="fine-print">This browser can&apos;t show notifications. Use Chrome on Android or a computer.</p>}
        {msg && <p className="fine-print" role="status">{msg}</p>}
      </div>

      {latest && (
        <div className="alert-bar" role="alert">
          <p><strong>New order {latest.order_number}</strong><br />
            {latest.customer_name}{latest.governorate ? `, ${latest.governorate}` : ""}. {latest.pairs} {latest.pairs === 1 ? "pair" : "pairs"}, {formatMoney(Number(latest.total))}, {latest.payment_method === "cod" ? "cash on delivery" : "paid by card"}.</p>
          <div className="action-row">
            <Link className="btn btn-primary btn-small" href={`/admin/orders/${latest.order_number}`} onClick={() => setLatest(null)}>Open order</Link>
            <button className="btn btn-ghost btn-small" onClick={() => setLatest(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </nav>
  );
}
