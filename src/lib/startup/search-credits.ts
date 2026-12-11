import { createAdminClient } from "@/lib/supabase/admin";

export const SEARCH_CREDIT_CAP = 1000;
export const SEARCHES_PER_CHECK = 2;

export const SEARCH_LEDGER_SETUP_HINT =
  "Run supabase/scripts/setup_startup_search_ledger.sql in the Supabase SQL Editor. The market check also needs SUPABASE_SERVICE_ROLE_KEY so the free 1,000-credit cap can be saved. No payment is involved.";

export type CreditHold =
  | { ok: true; reserved: number; remaining: number }
  | { ok: false; reason: "missing-admin" | "missing-table" | "cap" | "provider" };

function missingTable(message: string): boolean {
  return /startup_search_ledger|reserve_startup_search_credits|release_startup_search_credits/i.test(message);
}

export async function reserveSearchCredits(needed: number): Promise<CreditHold> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, reason: "missing-admin" };
  const request = Math.max(1, Math.min(SEARCHES_PER_CHECK, Math.round(needed)));
  const { data, error } = await admin.rpc("reserve_startup_search_credits", { needed: request });
  if (error) return { ok: false, reason: missingTable(error.message) ? "missing-table" : "provider" };
  const reserved = typeof data === "number" ? data : 0;
  if (reserved < 1) return { ok: false, reason: "cap" };
  const remaining = await searchCreditsRemaining();
  return { ok: true, reserved, remaining: remaining ?? SEARCH_CREDIT_CAP };
}

export async function releaseSearchCredits(unused: number): Promise<void> {
  if (unused < 1) return;
  const admin = createAdminClient();
  if (!admin) return;
  await admin.rpc("release_startup_search_credits", {
    unused: Math.max(1, Math.min(SEARCHES_PER_CHECK, Math.round(unused))),
  });
}

export async function searchCreditsRemaining(): Promise<number | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin.rpc("startup_search_credits_remaining");
  if (error || typeof data !== "number") return null;
  return data;
}
