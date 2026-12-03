import "server-only";
import webpush from "web-push";
import { STORE } from "./config";

/** Phone and browser notifications for the store admin (Web Push, no outside account needed). */
export interface PushSub { endpoint: string; p256dh: string; auth: string }
export interface PushMessage { title: string; body: string; url: string; tag?: string }

const PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const PRIVATE = process.env.VAPID_PRIVATE_KEY;

export const pushEnabled = () => Boolean(PUBLIC && PRIVATE);

/** Sends to every subscription. Returns the endpoints the push service says are gone, so they can be removed. */
export async function sendPush(subs: PushSub[], msg: PushMessage): Promise<{ sent: number; gone: string[] }> {
  if (!PUBLIC || !PRIVATE || subs.length === 0) return { sent: 0, gone: [] };
  webpush.setVapidDetails(`mailto:${STORE.email}`, PUBLIC, PRIVATE);
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(subs.map(async s => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 60 * 60 * 24, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(s.endpoint);
      else console.error("Push failed", code, e instanceof Error ? e.message : e);
    }
  }));
  return { sent, gone };
}
