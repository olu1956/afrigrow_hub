export const STARTUP_STAGE_OUTPUTS_TABLE = "startup_stage_outputs" as const;

export const STARTUP_STAGE_OUTPUTS_SETUP_HINT =
  "Run supabase/scripts/setup_startup_stage_outputs.sql in the Supabase SQL Editor, then refresh.";

export function isMissingStartupStageTable(message: string): boolean {
  return /startup_stage_outputs/i.test(message);
}
