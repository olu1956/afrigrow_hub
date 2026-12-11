import { isSupabaseAuthEnabled } from "@/lib/auth/config";
import { createClient } from "@/lib/supabase/server";

export async function requireMember() {
  if (!isSupabaseAuthEnabled()) {
    return {
      ok: false as const,
      error: "Sign-in is not configured in this environment.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "You must be logged in." };
  }

  return { ok: true as const, supabase, user };
}
