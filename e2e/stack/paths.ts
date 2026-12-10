import path from "node:path";
import { fileURLToPath } from "node:url";

export const e2eDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const repoRoot = path.resolve(e2eDir, "..");
export const apiDir = path.join(repoRoot, "apps", "api");
export const mobileDir = path.join(repoRoot, "apps", "mobile");
export const webDir = path.join(repoRoot, "apps", "web");
export const stackDir = path.join(e2eDir, ".stack");
export const stackFile = path.join(stackDir, "stack.json");
