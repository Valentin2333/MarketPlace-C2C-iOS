import { hasTable } from "../db/schema.js";
import { features } from "./env.js";

const TABLE_GATES = [
  {
    flag: "USER_BLOCKING_ENABLED",
    enabled: features.userBlocking,
    table: "user_blocks",
    migration: "0007_user_blocks.sql",
  },
  {
    flag: "MESSAGE_REPORTS_ENABLED",
    enabled: features.messageReports,
    table: "message_reports",
    migration: "0008_message_reports.sql",
  },
] as const;

export async function userBlockingActive(): Promise<boolean> {
  return features.userBlocking() && (await hasTable("user_blocks"));
}

export async function messageReportsActive(): Promise<boolean> {
  return features.messageReports() && (await hasTable("message_reports"));
}

export async function missingFeatureTableWarnings(): Promise<string[]> {
  const warnings: string[] = [];
  for (const gate of TABLE_GATES) {
    if (gate.enabled() && !(await hasTable(gate.table))) {
      warnings.push(
        `${gate.flag} is true but the ${gate.table} table is missing (apply ${gate.migration}); the feature stays off`,
      );
    }
  }
  return warnings;
}
