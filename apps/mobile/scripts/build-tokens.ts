import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type ColorScheme, colors, radii } from "../src/theme/tokens.ts";

const appRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const outputFile = path.join(appRoot, "src", "theme", "theme.generated.css");

const toKebab = (name: string): string =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const colorDeclarations = (scheme: ColorScheme, indent: string): string[] =>
  Object.entries(colors[scheme]).map(
    ([name, value]) => `${indent}--color-${toKebab(name)}: ${value};`,
  );

const radiusDeclarations = Object.entries(radii)
  .filter(([name]) => name !== "full")
  .map(([name, value]) => `  --radius-${name}: ${value}px;`);

const css = [
  "@theme {",
  "  --color-*: initial;",
  ...colorDeclarations("light", "  "),
  ...radiusDeclarations,
  "}",
  "",
  "@layer theme {",
  "  :root {",
  "    @variant light {",
  ...colorDeclarations("light", "      "),
  "    }",
  "",
  "    @variant dark {",
  ...colorDeclarations("dark", "      "),
  "    }",
  "  }",
  "}",
  "",
].join("\n");

writeFileSync(outputFile, css);
console.log(`build-tokens: wrote ${path.relative(appRoot, outputFile)}`);
