"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Approve, hide, or reply to a review. Approved reviews show on the shoe page and in Google results. */
export async function moderateReview(form: FormData) {
  const id = String(form.get("id") ?? "");
  const action = String(form.get("action") ?? "");
  const response = form.get("response");
  if (!/^[0-9a-f-]{36}$/.test(id) || !["approve", "hide", "reply"].includes(action)) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_moderate_review", { p_id: id, p_action: action, p_response: response === null ? null : String(response) });
  if (error) throw new Error(error.message === "FORBIDDEN" ? "Only the store admin can do this. Sign in again." : "That didn't save. Refresh and try again.");
  updateTag("reviews");
  revalidatePath("/admin/reviews");
  revalidatePath("/admin");
}
