import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type ColorScheme,
  colors,
  fontFamily,
  radii,
  SPACING_UNIT,
  shadows,
  textStyles,
} from "../src/theme/tokens.ts";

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

const textDeclarations = Object.entries(textStyles).flatMap(([name, style]) => [
  `  --text-${toKebab(name)}: ${style.size}px;`,
  `  --text-${toKebab(name)}--line-height: ${style.lineHeight}px;`,
  ...(style.tracking === 0
    ? []
    : [`  --text-${toKebab(name)}--letter-spacing: ${style.tracking}px;`]),
]);

const shadowDeclarations = Object.entries(shadows).map(
  ([name, value]) => `  --shadow-${name}: ${value};`,
);

const css = [
  "@theme {",
  "  --color-*: initial;",
  ...colorDeclarations("light", "  "),
  `  --spacing: ${SPACING_UNIT}px;`,
  ...radiusDeclarations,
  "  --text-*: initial;",
  ...textDeclarations,
  "  --shadow-*: initial;",
  ...shadowDeclarations,
  `  --font-sans: ${fontFamily.web};`,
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
