"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface ActionState { ok?: string; error?: string }

const ERRORS: Record<string, string> = {
  FORBIDDEN: "Only the store admin can do this. Sign in again.",
  NOT_FOUND: "This order no longer exists.",
  NOT_COD: "Only cash orders are marked as paid here. Card payments are recorded automatically.",
  NOT_DELIVERED: "Mark the order as shipped first."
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
