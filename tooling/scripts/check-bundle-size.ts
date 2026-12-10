import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);

const distDir = path.join(repoRoot, "apps", "mobile", "dist");
const baselinePath = path.join(repoRoot, "tooling", "bundle-baseline.json");

type Baseline = {
  webInitialGzipBytes: number;
  webInitialBudgetBytes: number;
  maxGrowthRatio: number;
};

function initialScripts(dir: string): string[] {
  const html = readFileSync(path.join(dir, "index.html"), "utf8");
  return [...html.matchAll(/<script[^>]+src="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((src): src is string => src !== undefined)
    .filter((src) => src.startsWith("/"));
}

function gzipSize(dir: string, src: string): number {
  return gzipSync(readFileSync(path.join(dir, src))).length;
}

function kB(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

function main(): number {
  if (!existsSync(path.join(distDir, "index.html"))) {
    console.error(
      "check-bundle-size: apps/mobile/dist/index.html is missing; run the mobile web build first.",
    );
    return 1;
  }
  const baseline = JSON.parse(readFileSync(baselinePath, "utf8")) as Baseline;
  const scripts = initialScripts(distDir);
  let total = 0;
  for (const src of scripts) {
    const size = gzipSize(distDir, src);
    total += size;
    console.log(`  ${kB(size).padStart(10)}  ${path.basename(src)}`);
  }
  const growthLimit = Math.round(
    baseline.webInitialGzipBytes * (1 + baseline.maxGrowthRatio),
  );
  console.log(
    `check-bundle-size: web initial JS ${kB(total)} gzip (budget ${kB(baseline.webInitialBudgetBytes)}, baseline ${kB(baseline.webInitialGzipBytes)}, growth limit ${kB(growthLimit)})`,
  );

  if (process.argv.includes("--update")) {
    writeFileSync(
      baselinePath,
      `${JSON.stringify({ ...baseline, webInitialGzipBytes: total }, null, 2)}\n`,
    );
    console.log("check-bundle-size: baseline updated.");
    return 0;
  }

  let failed = false;
  if (total > baseline.webInitialBudgetBytes) {
    console.error(
      `check-bundle-size: over the web initial JS budget by ${kB(total - baseline.webInitialBudgetBytes)}.`,
    );
    failed = true;
  }
  if (total > growthLimit) {
    console.error(
      `check-bundle-size: grew more than ${baseline.maxGrowthRatio * 100} % over the committed baseline. If intended, run "pnpm check:bundle --update" and commit tooling/bundle-baseline.json.`,
    );
    failed = true;
  }
  return failed ? 1 : 0;
}

process.exitCode = main();
