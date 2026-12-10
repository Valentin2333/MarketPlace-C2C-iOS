import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);
const mobileRoot = path.join(repoRoot, "apps", "mobile");
const SOURCE_DIRS = ["app", "src"];
const SOURCE_EXTENSION = /\.(ts|tsx)$/;
const IGNORED_DIRS = new Set(["node_modules", "dist", ".expo"]);

type Layer =
  | { kind: "app"; root: boolean }
  | { kind: "feature"; name: string; index: boolean; screen: boolean }
  | { kind: "ui" | "theme" | "data" | "platform" | "i18n" | "lib" | "config" }
  | { kind: "api-client" | "tanstack" | "shared" | "external" };

type LayerKind = Layer["kind"];

const ALLOWED_FEATURE_PAIRS: Record<string, readonly string[]> = {
  listings: ["session", "favorites", "moderation"],
  messages: ["session", "moderation"],
  profile: ["session", "moderation"],
  session: [],
};

const FORBIDDEN: Partial<Record<LayerKind, readonly LayerKind[]>> = {
  ui: ["app", "feature", "data", "api-client", "tanstack"],
  theme: ["app", "feature", "ui", "data", "api-client", "tanstack"],
  data: ["app", "feature", "ui", "theme"],
  platform: ["app", "feature", "ui", "theme", "data", "api-client"],
  i18n: ["app", "feature", "ui", "theme", "data", "platform", "api-client"],
  lib: ["app", "feature", "ui", "theme", "data", "platform", "api-client"],
  config: ["app", "feature", "ui", "theme", "data"],
};

function toPosix(file: string): string {
  return file.split(path.sep).join("/");
}

function layerOfFile(absolute: string): Layer | null {
  const relative = toPosix(path.relative(mobileRoot, absolute));
  if (relative.startsWith("..")) return null;
  if (relative.startsWith("app/")) {
    return { kind: "app", root: /^app\/_layout(\.\w+)?\.tsx$/.test(relative) };
  }
  const feature = /^src\/features\/([^/]+)\/(.+)$/.exec(relative);
  if (feature) {
    const [, name = "", rest = ""] = feature;
    return {
      kind: "feature",
      name,
      index: /^index(\.\w+)?\.tsx?$/.test(rest),
      screen: /^screens\/[^/]+\.tsx?$/.test(rest),
    };
  }
  const top = /^src\/([^/]+)\//.exec(relative)?.[1];
  switch (top) {
    case "ui":
    case "theme":
    case "data":
    case "platform":
    case "i18n":
    case "lib":
    case "config":
      return { kind: top };
    default:
      return null;
  }
}

function layerOfPackage(specifier: string): Layer {
  if (specifier.startsWith("@marketplace/api-client")) {
    return { kind: "api-client" };
  }
  if (specifier.startsWith("@marketplace/shared")) return { kind: "shared" };
  if (specifier.startsWith("@tanstack/")) return { kind: "tanstack" };
  return { kind: "external" };
}

function listSources(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return IGNORED_DIRS.has(entry.name) ? [] : listSources(full);
    }
    return SOURCE_EXTENSION.test(entry.name) && !entry.name.endsWith(".d.ts")
      ? [full]
      : [];
  });
}

function loadCompilerOptions(): ts.CompilerOptions {
  const configPath = path.join(mobileRoot, "tsconfig.json");
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error) {
    throw new Error(
      ts.flattenDiagnosticMessageText(config.error.messageText, "\n"),
    );
  }
  return ts.parseJsonConfigFileContent(config.config, ts.sys, mobileRoot)
    .options;
}

function violation(
  from: Layer,
  to: Layer,
  toFile: string | null,
): string | null {
  if (to.kind === "app") return "nothing may import app/ routes";
  if (from.kind === "feature" && to.kind === "feature") {
    if (from.name === to.name) return null;
    const allowed = ALLOWED_FEATURE_PAIRS[from.name] ?? ["session"];
    if (!allowed.includes(to.name)) {
      return `feature "${from.name}" may not import feature "${to.name}"`;
    }
    return to.index ? null : `import feature "${to.name}" through its index.ts`;
  }
  if (from.kind === "app") {
    if (to.kind === "feature" && !to.index && !to.screen) {
      return `import feature "${to.name}" through its index.ts or screens/`;
    }
    if (to.kind === "api-client") return "routes may not import the API client";
    if (to.kind === "data") {
      const providers =
        toFile !== null &&
        /\/src\/data\/providers\.tsx?$/.test(toPosix(toFile));
      return from.root && providers
        ? null
        : "only the root layout may import @/data/providers";
    }
    if (to.kind === "platform" && !from.root) {
      return "only the root layout may import platform services";
    }
    return null;
  }
  const forbidden = FORBIDDEN[from.kind];
  return forbidden?.includes(to.kind)
    ? `${from.kind} may not import ${to.kind}`
    : null;
}

const options = loadCompilerOptions();
const host = ts.createCompilerHost(options);
const findings: string[] = [];

for (const file of SOURCE_DIRS.flatMap((dir) =>
  listSources(path.join(mobileRoot, dir)),
)) {
  const from = layerOfFile(file);
  if (from === null) continue;
  const info = ts.preProcessFile(readFileSync(file, "utf8"), true, true);
  for (const reference of info.importedFiles) {
    const specifier = reference.fileName;
    const resolved = ts.resolveModuleName(specifier, file, options, host)
      .resolvedModule?.resolvedFileName;
    const isPackage = !specifier.startsWith(".") && !specifier.startsWith("@/");
    const to =
      resolved && !isPackage
        ? layerOfFile(path.resolve(resolved))
        : layerOfPackage(specifier);
    if (to === null) continue;
    const message = violation(from, to, resolved ?? null);
    if (message) {
      findings.push(
        `${toPosix(path.relative(repoRoot, file))}  "${specifier}": ${message}`,
      );
    }
  }
}

if (findings.length > 0) {
  for (const finding of findings) console.error(finding);
  console.error(
    `\n${findings.length} layer violation(s). See docs/architecture/mobile-layers.md §2.`,
  );
  process.exit(1);
}

console.log("check-boundaries: no layer violations.");
