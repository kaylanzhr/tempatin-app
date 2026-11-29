import "server-only";

import { redirect } from "next/navigation";
import { accountSettingsPath, isAccountRole } from "@/lib/auth/roles";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const accountSettingsLoginPath = `/login?next=${encodeURIComponent(accountSettingsPath)}`;

export async function getSettingsAccount() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect(accountSettingsLoginPath);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(accountSettingsLoginPath);

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name,role,is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (error) return null;
  if (!profile || profile.is_active !== true || !isAccountRole(profile.role)) {
    redirect("/login?status=akun-tidak-aktif");
  }

  const profileName = typeof profile.full_name === "string" ? profile.full_name.trim() : "";
  const metadataName = user.user_metadata.full_name;
  const fullName = profileName || (typeof metadataName === "string" ? metadataName.trim() : "");

  return { supabase, user, role: profile.role, fullName };
}
