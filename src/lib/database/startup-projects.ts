export const STARTUP_PROJECTS_TABLE = "startup_projects" as const;

export const STARTUP_PROJECTS_SETUP_HINT =
  "Run supabase/scripts/setup_startup_projects.sql in the Supabase SQL Editor, then refresh.";

export function isMissingStartupProjectsTable(message: string): boolean {
  return /startup_projects/i.test(message);
}
