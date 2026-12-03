"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { normaliseEgyptPhone } from "@/lib/config";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export interface ProfileState { ok?: boolean; error?: string }

export async function saveProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Your session ended. Sign in again to save." };

  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const rawPhone = String(form.get("phone") ?? "").trim();
  const phone = rawPhone ? normaliseEgyptPhone(rawPhone) : null;
  const sizeRaw = String(form.get("size") ?? "").trim();
  const size = sizeRaw ? Number(sizeRaw) : null;

  if (name.length < 2) return { error: "Enter your name." };
  if (rawPhone && !phone) return { error: "Enter an Egyptian mobile number, for example 010 1234 5678." };
  if (size !== null && (!Number.isFinite(size) || size < 20 || size > 50)) return { error: "Choose your size from the list." };

  const { error } = await supabase.from("profiles")
    .update({ full_name: name, phone, default_size: size, default_size_system: size ? "EU" : null })
    .eq("id", user.id);
  if (error) return { error: "We couldn't save your details. Try again." };
  return { ok: true };
}
