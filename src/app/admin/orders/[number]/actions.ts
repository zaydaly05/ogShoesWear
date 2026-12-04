"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface ActionState { ok?: string; error?: string }

const ERRORS: Record<string, string> = {
  FORBIDDEN: "Only the store admin can do this. Sign in again.",
  NOT_FOUND: "This order no longer exists.",
  NOT_COD: "Only cash orders are marked as paid here. Card payments are recorded automatically.",
  NOT_DELIVERED: "Mark the order as delivered before logging a return.",
  BAD_ITEM: "Choose the shoe that came back.",
  BAD_TYPE: "Choose refund or exchange.",
  NO_REASON: "Choose a reason.",
  BAD_QTY: "That's more pairs than are left to return on this line.",
  BAD_REFUND: "The refund can't be more than the order total.",
  NO_EXCHANGE: "Choose the size and colour to send instead.",
  EXCHANGE_SOLD_OUT: "That size is sold out. Choose another, or refund instead."
};

function message(raw: string) {
  if (raw.startsWith("BAD_TRANSITION")) return "That step isn't allowed from the order's current status. Refresh the page to see the latest status.";
  return ERRORS[raw] ?? "That didn't work. Refresh the page and try again.";
}

const done = (number: string) => {
  updateTag("stock");
  revalidatePath(`/admin/orders/${number}`);
  revalidatePath("/admin");
};

export async function setStatus(_prev: ActionState, form: FormData): Promise<ActionState> {
  const number = String(form.get("order") ?? "");
  const status = String(form.get("status") ?? "") || null;
  const note = String(form.get("note") ?? "").trim() || null;
  const carrier = String(form.get("carrier") ?? "").trim() || null;
  const tracking = String(form.get("tracking") ?? "").trim() || null;
  if (!status && !note && !carrier && !tracking) return { error: "Nothing to save." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_order_status", {
    p_order_number: number, p_status: status, p_note: note, p_carrier: carrier, p_tracking: tracking
  });
  if (error) return { error: message(error.message) };
  done(number);
  return { ok: status ? "Order updated." : "Saved." };
}

export async function markCodPaid(_prev: ActionState, form: FormData): Promise<ActionState> {
  const number = String(form.get("order") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_mark_cod_paid", { p_order_number: number });
  if (error) return { error: message(error.message) };
  done(number);
  return { ok: "Marked as paid and delivered." };
}

export async function logReturn(_prev: ActionState, form: FormData): Promise<ActionState> {
  const number = String(form.get("order") ?? "");
  const type = String(form.get("type") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  const other = String(form.get("note") ?? "").trim();
  const qty = Number(form.get("qty"));
  const refund = type === "return" ? Number(form.get("refund") || 0) : 0;
  if (!Number.isInteger(qty) || qty < 1) return { error: "Enter how many pairs came back." };
  if (!Number.isFinite(refund) || refund < 0) return { error: "Enter the refund in pounds, or 0." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_log_return", {
    p: {
      order: number, item: String(form.get("item") ?? ""), qty, type, reason, note: other || null, refund,
      restock: form.get("restock") === "on",
      refundAs: type === "return" && form.get("refundAs") === "credit" ? "credit" : "cash", exchangeVariant: type === "exchange" ? String(form.get("exchange") ?? "") : null
    }
  });
  if (error) return { error: message(error.message) };
  done(number);
  return { ok: type === "exchange" ? "Exchange logged. Send the new pair to the customer."
    : form.get("refundAs") === "credit" && refund > 0 ? "Return logged. The store credit code is under Store credit on this page." : "Return logged." };
}

export async function flagCustomer(_prev: ActionState, form: FormData): Promise<ActionState> {
  const number = String(form.get("order") ?? "");
  const phone = String(form.get("phone") ?? "");
  const requireCard = form.get("requireCard") === "on";
  const note = String(form.get("note") ?? "").trim() || null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_flag_customer", { p_phone: phone, p_require_card: requireCard, p_note: note });
  if (error) return { error: error.message === "INVALID_PHONE" ? "This order's phone number isn't a valid Egyptian mobile." : message(error.message) };
  revalidatePath(`/admin/orders/${number}`);
  revalidatePath("/admin/orders");
  return { ok: requireCard ? "Saved. This customer can only pay by card from now on." : "Saved. Cash on delivery is allowed for this customer." };
}

/** Logs that the admin opened WhatsApp for this order, so the history shows it. */
export async function logWhatsapp(number: string, kind: "confirm" | "shipped" | "credit" | "other") {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_log_whatsapp", { p_order: number, p_kind: kind });
  if (!error) revalidatePath(`/admin/orders/${number}`);
}
