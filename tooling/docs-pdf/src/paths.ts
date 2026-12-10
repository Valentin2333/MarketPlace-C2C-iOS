import path from "node:path";
import { fileURLToPath } from "node:url";

export const packageRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const repoRoot = path.resolve(packageRoot, "..", "..");
export const docsPdfDir = path.join(repoRoot, "docs", "pdf");
export const sourceDir = path.join(docsPdfDir, "src");
export const cacheDir = path.join(packageRoot, ".cache");
export const mermaidCacheDir = path.join(cacheDir, "mermaid");
export const buildDir = path.join(cacheDir, "build");
export const verifyDir = path.join(cacheDir, "verify");
export const styleFile = path.join(packageRoot, "src", "style.css");

export function pdfFileName(appName: string): string {
  return `${appName}-iOS-Technical-Documentation.pdf`;
}
