"use server";

import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/session";
import { pushEnabled, sendPush } from "@/lib/push";

/** Sends a test notification to the signed-in admin's own phones and browsers. */
export async function sendTestPush(): Promise<{ ok?: string; error?: string }> {
  const user = await getSessionUser();
  if (!user?.isAdmin) return { error: "Only the store admin can do this. Sign in again." };
  if (!pushEnabled()) return { error: "Notifications aren't set up on the server yet." };
  const supabase = await createClient();
  const { data } = await supabase.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", user.id);
  if (!data?.length) return { error: "Turn on notifications on this device first." };
  const { sent, gone } = await sendPush(data, {
    title: "Notifications are on",
    body: "You'll get a message like this for every new order.",
    url: "/admin/orders",
    tag: "test"
  });
  await Promise.all(gone.map(e => supabase.rpc("admin_push_unsubscribe", { p_endpoint: e })));
  return sent ? { ok: `Test sent to ${sent} ${sent === 1 ? "device" : "devices"}.` } : { error: "The test couldn't be delivered. Turn notifications off and on again." };
}
