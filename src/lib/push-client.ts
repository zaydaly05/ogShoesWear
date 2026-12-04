"use client";

import { supabaseBrowser } from "./supabase/browser";

/** Browser side of Web Push: shared by the admin's order alerts and customers' "notify me" button. */
const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

export type PushSupport = "ok" | "ios" | "unsupported" | "blocked";

function keyBytes(base64: string) {
  const s = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}

/** "ios": an iPhone or iPad that has to add the site to its Home Screen before it can get notifications. */
export function pushSupport(): PushSupport {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !VAPID) return ios ? "ios" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return "ok";
}

export async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/**
 * Asks for permission (no prompt if it was already given), subscribes this browser and saves it
 * for the signed-in user, with the language their messages should be in.
 * Returns "denied" or "dismissed" when the person says no.
 */
export async function subscribeThisDevice(rpc: "push_subscribe" | "admin_push_subscribe", locale?: "en" | "ar"): Promise<"ok" | "denied" | "dismissed"> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "dismissed";
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) });
  const j = sub.toJSON();
  const device = `${navigator.platform || ""} ${/Mobile/.test(navigator.userAgent) ? "phone" : "computer"}`.trim();
  const { error } = await supabaseBrowser().rpc(rpc, { p: { endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, device, locale } });
  if (error) throw error;
  return "ok";
}
