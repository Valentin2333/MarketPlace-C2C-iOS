import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { colors } from "../src/theme/tokens.ts";

type Page = {
  setViewportSize: (size: { width: number; height: number }) => Promise<void>;
  setContent: (html: string) => Promise<void>;
  screenshot: (options: {
    omitBackground: boolean;
    clip: { x: number; y: number; width: number; height: number };
  }) => Promise<Buffer>;
};

type Browser = {
  newPage: () => Promise<Page>;
  close: () => Promise<void>;
};

type Playwright = {
  chromium: { launch: () => Promise<Browser> };
};

type Asset = {
  file: string;
  size: number;
  rounded: boolean;
  glyphRatio: number;
  opaque: boolean;
};

const appRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const imagesDir = path.join(appRoot, "assets", "images");
const e2eManifest = path.join(appRoot, "..", "..", "e2e", "package.json");

const MARK_RADIUS_RATIO = 0.28;
const GLYPH_BOX = 24;

const assets: readonly Asset[] = [
  {
    file: "icon.png",
    size: 1024,
    rounded: false,
    glyphRatio: 0.5,
    opaque: true,
  },
  {
    file: "splash-icon.png",
    size: 1024,
    rounded: true,
    glyphRatio: 0.6,
    opaque: false,
  },
  {
    file: "favicon.png",
    size: 196,
    rounded: true,
    glyphRatio: 0.6,
    opaque: false,
  },
];

function glyphPath(svg: string): string {
  const match = svg.match(/<path d="([^"]+)"/);
  if (!match?.[1]) {
    throw new Error("brand-mark.svg has no glyph path");
  }
  return match[1];
}

function markSvg(asset: Asset, glyph: string): string {
  const { size } = asset;
  const radius = asset.rounded ? size * MARK_RADIUS_RATIO : 0;
  const box = size * asset.glyphRatio;
  const offset = (size - box) / 2;
  const scale = box / GLYPH_BOX;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `<rect width="${size}" height="${size}" rx="${radius}" fill="${colors.light.brand}"/>`,
    `<g transform="translate(${offset} ${offset}) scale(${scale})" fill="${colors.light.onBrand}">`,
    `<path d="${glyph}"/>`,
    "</g>",
    "</svg>",
  ].join("");
}

function pageHtml(svg: string): string {
  return `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`;
}

async function main(): Promise<void> {
  const glyph = glyphPath(
    readFileSync(path.join(imagesDir, "brand-mark.svg"), "utf8"),
  );
  const playwright = createRequire(e2eManifest)(
    "@playwright/test",
  ) as Playwright;
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    for (const asset of assets) {
      await page.setViewportSize({ width: asset.size, height: asset.size });
      await page.setContent(pageHtml(markSvg(asset, glyph)));
      const png = await page.screenshot({
        omitBackground: !asset.opaque,
        clip: { x: 0, y: 0, width: asset.size, height: asset.size },
      });
      writeFileSync(path.join(imagesDir, asset.file), png);
      console.log(
        `render-brand-assets: wrote ${asset.file} (${asset.size}x${asset.size})`,
      );
    }
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
