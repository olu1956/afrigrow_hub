export const MEMBER_JOURNEY_STATES_TABLE = "member_journey_states" as const;
export const STARTUP_DRAFTS_TABLE = "startup_drafts" as const;
export const SBF_SUBMISSIONS_TABLE = "sbf_submissions" as const;
export const MEMBER_NOTIFICATIONS_TABLE = "member_notifications" as const;

export const JOURNEY_SETUP_HINT =
  "Run supabase/scripts/setup_member_growth_journey.sql in the Supabase SQL Editor, then refresh.";

export function isMissingEngagementTable(message: string): boolean {
  return /member_journey_states|startup_drafts|sbf_submissions|member_notifications/i.test(
    message,
  );
}

export type MilestoneKey =
  | "profile"
  | "finance"
  | "academy"
  | "startup"
  | "directory"
  | "invoice"
  | "friday";

export type MilestoneStatus = "not_started" | "in_progress" | "completed" | "skipped";

export type FridayStatus =
  | "draft"
  | "submitted"
  | "needs_changes"
  | "approved"
  | "declined"
  | "published";

export const MILESTONE_KEYS: MilestoneKey[] = [
  "profile",
  "finance",
  "academy",
  "startup",
  "directory",
  "invoice",
  "friday",
];

export const DISMISS_REASONS = [
  { id: "later", label: "Remind me later" },
  { id: "elsewhere", label: "I am already doing this elsewhere" },
  { id: "not_relevant", label: "Not relevant to my business" },
] as const;

export type DismissReasonId = (typeof DISMISS_REASONS)[number]["id"];
